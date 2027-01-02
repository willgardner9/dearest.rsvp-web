// Read and save the data of a party on the internal port of the API. There is no cache.
// WARNING: An address, a body or an error can hold a name or a token. Do not write them
// to a log.

import type { PartyRsvp } from "@dearest/blocks";
import * as v from "valibot";
import { TIMEOUT_MS } from "./siteSource";

// `names` has the names of the guests of the party, without the plus ones.
export type FoundParty = { id: string; names: string[] };
export type Result<T> = { kind: "ok"; value: T } | { kind: "missing" } | { kind: "unavailable" };
export type SaveBody = {
  replies: {
    event_id: string;
    guest_id: string;
    attending: boolean;
    /** By the ID of the question. */
    answers: Record<string, string>;
  }[];
  plus_one_names: { guest_id: string; name: string | null }[];
};
// An answer that the API does not accept.
export type Problem = { eventId: string; guestId: string; questionId: string; code: string };
export type SaveResult =
  | Result<PartyRsvp>
  | { kind: "changed" }
  | { kind: "rejected"; problems: Problem[] };
export type GuestApi = {
  partyByToken(slug: string, token: string): Promise<Result<FoundParty>>;
  partiesByName(slug: string, name: string): Promise<Result<FoundParty[]>>;
  readRsvp(slug: string, partyId: string): Promise<Result<PartyRsvp>>;
  saveRsvp(slug: string, partyId: string, body: SaveBody): Promise<SaveResult>;
};

const partySchema = v.pipe(
  v.object({ id: v.string(), guests: v.array(v.object({ name: v.string() })) }),
  v.transform(({ id, guests }): FoundParty => ({ id, names: guests.map(({ name }) => name) })),
);

const personSchema = v.pipe(
  v.object({
    guest_id: v.string(),
    name: v.nullable(v.string()),
    plus_one_of: v.nullable(v.string()),
    attending: v.nullable(v.boolean()),
    answers: v.record(v.string(), v.string()),
  }),
  v.transform(({ guest_id, plus_one_of, ...person }) => ({
    ...person,
    guestId: guest_id,
    plusOneOf: plus_one_of,
  })),
);

const questionSchema = v.object({
  id: v.string(),
  kind: v.picklist(["text", "choice"]),
  label: v.string(),
  required: v.boolean(),
  options: v.array(v.object({ id: v.string(), label: v.string() })),
});

const eventSchema = v.pipe(
  v.object({
    id: v.string(),
    name: v.string(),
    date: v.nullable(v.string()),
    start_time: v.nullable(v.string()),
    time_zone: v.string(),
    place: v.nullable(v.string()),
    note: v.nullable(v.string()),
    questions: v.array(questionSchema),
    people: v.array(personSchema),
  }),
  v.transform(({ start_time, time_zone, ...event }) => ({
    ...event,
    startTime: start_time,
    timeZone: time_zone,
  })),
);

const rsvpSchema = v.pipe(
  v.object({ party_id: v.string(), names: v.array(v.string()), events: v.array(eventSchema) }),
  v.transform(({ party_id, names, events }): PartyRsvp => ({ partyId: party_id, names, events })),
);

// The body of a `400` for answers that are not good.
const problemsSchema = v.pipe(
  v.object({
    problems: v.array(
      v.pipe(
        v.object({
          event_id: v.string(),
          guest_id: v.string(),
          question_id: v.string(),
          code: v.string(),
        }),
        v.transform(({ event_id, guest_id, question_id, code }): Problem => ({
          eventId: event_id,
          guestId: guest_id,
          questionId: question_id,
          code,
        })),
      ),
    ),
  }),
  v.transform(({ problems }) => problems),
);

// `status` is `null` if there is no answer, or if the body is not valid.
type Answer<T> =
  | { kind: "ok"; value: T }
  | { kind: "missing" }
  | { kind: "failed"; status: number | null; problems: Problem[] };

// The API takes a JSON body only with this header.
const jsonBody = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export function createGuestApi(options: {
  apiUrl: string;
  fetch?: typeof fetch;
  log?: (message: string) => void;
}): GuestApi {
  const {
    apiUrl,
    fetch: request = fetch,
    log = (message: string) => console.error(message),
  } = options;
  // A final `/` gives a `//internal` path, and the API does not know that path.
  const baseUrl = apiUrl.replace(/\/+$/, "");
  const siteUrl = (slug: string) => `${baseUrl}/internal/sites/${encodeURIComponent(slug)}`;
  const rsvpUrl = (slug: string, partyId: string) =>
    `${siteUrl(slug)}/parties/${encodeURIComponent(partyId)}/rsvp`;

  async function send<T>(
    url: string,
    schema: v.GenericSchema<unknown, T>,
    init?: RequestInit,
  ): Promise<Answer<T>> {
    let reason: string;
    let status: number | null = null;
    let problems: Problem[] = [];
    try {
      const response = await request(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (response.status === 200) {
        const body = v.safeParse(schema, await response.json());
        if (body.success) return { kind: "ok", value: body.output };
        reason = "bad body";
      } else {
        status = response.status;
        if (status === 400) {
          // A `400` without problems, or with a body that is not JSON, gives an empty list.
          const body = v.safeParse(problemsSchema, await response.json().catch(() => null));
          if (body.success) problems = body.output;
        } else {
          // Release the connection. This code does not read the body.
          await response.body?.cancel();
        }
        if (status === 404) return { kind: "missing" };
        reason = `status ${status}`;
      }
    } catch (error) {
      // Use only the name. The message of a parse error can hold a part of the body.
      reason = error instanceof Error ? error.name : "unknown error";
    }
    log(`sites: a call to the API failed (${reason})`);
    return { kind: "failed", status, problems };
  }

  async function read<T>(
    url: string,
    schema: v.GenericSchema<unknown, T>,
    init?: RequestInit,
  ): Promise<Result<T>> {
    const answer = await send(url, schema, init);
    return answer.kind === "failed" ? { kind: "unavailable" } : answer;
  }

  return {
    partyByToken: (slug, token) =>
      read(`${siteUrl(slug)}/invites/${encodeURIComponent(token)}`, partySchema),
    // A `POST`, so that a name is never in a URL.
    partiesByName: (slug, name) =>
      read(`${siteUrl(slug)}/party-lookup`, v.array(partySchema), jsonBody("POST", { name })),
    readRsvp: (slug, partyId) => read(rsvpUrl(slug, partyId), rsvpSchema),
    async saveRsvp(slug, partyId, body) {
      // The API removes a name with a blank text. It does not accept `null`.
      const plusOneNames = body.plus_one_names.map((entry) => ({
        ...entry,
        name: entry.name ?? "",
      }));
      const answer = await send(
        rsvpUrl(slug, partyId),
        rsvpSchema,
        jsonBody("PUT", { ...body, plus_one_names: plusOneNames }),
      );
      if (answer.kind !== "failed") return answer;
      if (answer.status === 409) return { kind: "changed" };
      if (answer.status === 400) return { kind: "rejected", problems: answer.problems };
      return { kind: "unavailable" };
    },
  };
}
