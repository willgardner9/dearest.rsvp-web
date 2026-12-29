// Read published sites from the internal port of the API, and keep them in memory.
// WARNING: A response body can hold the site password. Do not write a body to a log.

import { parseBlock, parseDocument, type SiteDocument } from "@dearest/blocks";
import { parseWeddingDate } from "./weddingDate";

// Keep a `found` or `missing` result for this time.
export const TTL_MS = 30_000;
// If a fetch fails, return a `found` copy that is younger than this.
export const STALE_MS = 3_600_000;
// After a failed fetch with a copy, do not fetch again for this time.
export const RETRY_MS = 5_000;
// Stop a fetch after this time.
export const TIMEOUT_MS = 2_000;
// Above this number of entries, remove the oldest `missing` entry, or else the oldest entry.
export const MAX_ENTRIES = 1_000;

export type PublishedSite = {
  name: string;
  publishedAt: string;
  securityLevel: string;
  password: string | null;
  // `YYYY-MM-DD`. `null` if the API does not give a real day.
  weddingDate: string | null;
  // `null` if the document of the API is not valid.
  document: SiteDocument | null;
};
export type SiteResult =
  | { kind: "found"; site: PublishedSite }
  | { kind: "missing" }
  | { kind: "unavailable" };
export type SiteSource = (slug: string) => Promise<SiteResult>;

type KeptResult = Exclude<SiteResult, { kind: "unavailable" }>;
// `fetchedAt` is the time of the last good fetch. `retryAt` is the end of the wait after a failure.
type Entry = { result: KeptResult; fetchedAt: number; retryAt: number };

// The limits of the log for the bad blocks of one document.
const MAX_BLOCK_LINES = 5;
const MAX_LOG_FIELD = 100;

// The text comes from the document. It can be long, or it can have a newline.
const logField = (text: string) => JSON.stringify(text.slice(0, MAX_LOG_FIELD));

// The log has the ID and the type of a bad block. It does not have the content.
function readDocument(raw: unknown, slug: string, log: (message: string) => void) {
  const document = parseDocument(raw);
  if (!document) {
    log(`sites: the document of ${slug} is not valid`);
    return null;
  }
  const bad = document.pages.flatMap((page) => page.blocks).filter((block) => !parseBlock(block));
  for (const { id, type } of bad.slice(0, MAX_BLOCK_LINES)) {
    log(`sites: skipped the block ${logField(id)} (${logField(type)}) of ${slug}`);
  }
  if (bad.length > MAX_BLOCK_LINES) {
    log(`sites: skipped ${bad.length - MAX_BLOCK_LINES} more blocks of ${slug}`);
  }
  return document;
}

// Give null if the body does not have the necessary strings.
function parseSite(
  body: unknown,
  slug: string,
  log: (message: string) => void,
): PublishedSite | null {
  if (typeof body !== "object" || body === null) return null;
  const fields = body as Record<string, unknown>;
  const { name, published_at, security_level, password, wedding_date, document } = fields;
  if (
    typeof name !== "string" ||
    typeof published_at !== "string" ||
    typeof security_level !== "string"
  ) {
    return null;
  }
  return {
    name,
    publishedAt: published_at,
    securityLevel: security_level,
    password: typeof password === "string" ? password : null,
    weddingDate: parseWeddingDate(wedding_date),
    document: readDocument(document, slug, log),
  };
}

export function createSiteSource(options: {
  apiUrl: string;
  fetch?: typeof fetch;
  now?: () => number;
  log?: (message: string) => void;
}): SiteSource {
  const {
    apiUrl,
    fetch: request = fetch,
    now = Date.now,
    log = (message: string) => console.error(message),
  } = options;
  // A final `/` gives a `//internal` path, and the API does not know that path.
  const baseUrl = apiUrl.replace(/\/+$/, "");
  // A `Map` keeps the insert order, so the first key is the oldest entry.
  const entries = new Map<string, Entry>();
  // The fetches that did not end.
  const pending = new Map<string, Promise<SiteResult>>();

  // Give the result of the API, or null if the fetch fails.
  async function fetchSite(slug: string): Promise<KeptResult | null> {
    let reason: string;
    try {
      const response = await request(`${baseUrl}/internal/sites/${encodeURIComponent(slug)}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status === 200) {
        const site = parseSite(await response.json(), slug, log);
        if (site) return { kind: "found", site };
        reason = "bad body";
      } else {
        // Release the connection. The source does not read this body.
        await response.body?.cancel();
        if (response.status === 404) return { kind: "missing" };
        reason = `status ${response.status}`;
      }
    } catch (error) {
      // Use only the name. The message of a parse error can hold a part of the body.
      reason = error instanceof Error ? error.name : "unknown error";
    }
    log(`sites: a fetch from the API failed (${reason})`);
    return null;
  }

  function keep(slug: string, result: KeptResult) {
    const time = now();
    // Delete first, so that this entry becomes the newest one.
    entries.delete(slug);
    entries.set(slug, { result, fetchedAt: time, retryAt: time });
    if (entries.size > MAX_ENTRIES) removeOne(slug);
  }

  // Remove a `missing` entry first. Thus unknown slugs do not remove the copies that the
  // source needs when the API fails. The newest entry stays.
  function removeOne(newest: string) {
    for (const [slug, entry] of entries) {
      if (slug !== newest && entry.result.kind === "missing") {
        entries.delete(slug);
        return;
      }
    }
    // All other entries are `found`. Remove the oldest one.
    entries.delete(entries.keys().next().value!);
  }

  // A copy that the source can return when a fetch fails.
  function isUsable(entry: Entry, time: number) {
    return entry.result.kind === "found" && time - entry.fetchedAt < STALE_MS;
  }

  async function refresh(slug: string): Promise<SiteResult> {
    const result = await fetchSite(slug);
    if (result) {
      keep(slug, result);
      return result;
    }
    const time = now();
    const old = entries.get(slug);
    if (old && isUsable(old, time)) {
      old.retryAt = time + RETRY_MS;
      return old.result;
    }
    entries.delete(slug);
    return { kind: "unavailable" };
  }

  return async (slug) => {
    const entry = entries.get(slug);
    if (entry) {
      const time = now();
      if (time - entry.fetchedAt < TTL_MS) return entry.result;
      if (time < entry.retryAt && isUsable(entry, time)) return entry.result;
    }
    let fetched = pending.get(slug);
    if (!fetched) {
      fetched = refresh(slug).finally(() => pending.delete(slug));
      pending.set(slug, fetched);
    }
    return fetched;
  };
}
