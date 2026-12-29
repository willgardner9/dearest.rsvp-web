import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createSiteSource } from "./siteSource";

const home = { id: "p1", kind: "home", slug: "", title: "Home", blocks: [] };
const document = { schemaVersion: 1, pages: [home] };

const body = {
  document,
  published_at: "2026-11-27T10:00:00Z",
  security_level: "open",
  password: null,
  name: "Alex & Sam",
};

const found = {
  kind: "found",
  site: {
    name: "Alex & Sam",
    publishedAt: "2026-11-27T10:00:00Z",
    securityLevel: "open",
    password: null,
    weddingDate: null,
    document,
  },
};

const ok = async () => new Response(JSON.stringify(body), { status: 200 });
const notFound = async () => new Response('{"error":"not_found"}', { status: 404 });
const down = async (): Promise<Response> => {
  throw new TypeError("fetch failed");
};
const respond = (text: string, status = 200) => {
  return async () => new Response(text, { status });
};

// Make a source with a fake `fetch` and a fake clock. A test moves the clock with `clock.time`.
function setup(answer: () => Promise<Response> = ok, apiUrl = "http://api:3001") {
  const clock = { time: 0 };
  const fetch = vi.fn<typeof globalThis.fetch>(answer);
  const log = vi.fn<(message: string) => void>();
  const getSite = createSiteSource({
    apiUrl,
    fetch,
    now: () => clock.time,
    log,
  });
  return { clock, fetch, log, getSite };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createSiteSource", () => {
  it("maps_the_api_body", async () => {
    const { fetch, getSite } = setup();

    await expect(getSite("alex-and-sam")).resolves.toEqual(found);
    expect(fetch.mock.calls[0][0]).toBe("http://api:3001/internal/sites/alex-and-sam");
  });

  it("maps_the_wedding_date", async () => {
    const { getSite } = setup(respond(JSON.stringify({ ...body, wedding_date: "2027-06-12" })));

    await expect(getSite("alex-and-sam")).resolves.toMatchObject({
      kind: "found",
      site: { weddingDate: "2027-06-12" },
    });
  });

  // An older version of the API does not give the date.
  it.each([undefined, "soon"])(
    "a_body_without_a_valid_date_still_gives_the_site: %s",
    async (date) => {
      const { getSite } = setup(respond(JSON.stringify({ ...body, wedding_date: date })));

      await expect(getSite("alex-and-sam")).resolves.toEqual(found);
    },
  );

  it("parses_the_document", async () => {
    const block = { id: "b1", type: "text", content: { heading: "Travel" } };
    const valid = { schemaVersion: 1, pages: [{ ...home, blocks: [block] }] };
    const { log, getSite } = setup(respond(JSON.stringify({ ...body, document: valid })));

    await expect(getSite("alex-and-sam")).resolves.toMatchObject({
      kind: "found",
      site: { document: valid },
    });
    expect(log).not.toHaveBeenCalled();
  });

  it("bad_document_gives_null", async () => {
    const { log, getSite } = setup(respond(JSON.stringify({ ...body, document: { pages: 1 } })));

    await expect(getSite("alex-and-sam")).resolves.toMatchObject({
      kind: "found",
      site: { document: null },
    });
    expect(log.mock.calls).toEqual([["sites: the document of alex-and-sam is not valid"]]);
  });

  it("logs_a_bad_block_without_its_content", async () => {
    const block = { id: "b1", type: "photo", content: "secret-text" };
    const bad = { schemaVersion: 1, pages: [{ ...home, blocks: [block] }] };
    const { clock, log, getSite } = setup(respond(JSON.stringify({ ...body, document: bad })));

    await getSite("alex-and-sam");
    clock.time = 29_999;
    await getSite("alex-and-sam");

    expect(log.mock.calls).toEqual([['sites: skipped the block "b1" ("photo") of alex-and-sam']]);
  });

  it("escapes_and_cuts_the_id_and_the_type_of_a_bad_block", async () => {
    const block = { id: "a\nb", type: "x".repeat(200) };
    const bad = { schemaVersion: 1, pages: [{ ...home, blocks: [block] }] };
    const { log, getSite } = setup(respond(JSON.stringify({ ...body, document: bad })));

    await getSite("alex-and-sam");

    expect(log.mock.calls).toEqual([
      [`sites: skipped the block "a\\nb" ("${"x".repeat(100)}") of alex-and-sam`],
    ]);
  });

  it("writes_at_most_5_lines_for_the_bad_blocks_of_a_document", async () => {
    const blocks = Array.from({ length: 8 }, (_, index) => ({ id: `b${index}`, type: "photo" }));
    const bad = { schemaVersion: 1, pages: [{ ...home, blocks }] };
    const { log, getSite } = setup(respond(JSON.stringify({ ...body, document: bad })));

    await getSite("alex-and-sam");

    expect(log.mock.calls).toEqual([
      ...[0, 1, 2, 3, 4].map((index) => [
        `sites: skipped the block "b${index}" ("photo") of alex-and-sam`,
      ]),
      ["sites: skipped 3 more blocks of alex-and-sam"],
    ]);
  });

  it.each(["http://api:3001/", "http://api:3001//"])(
    "removes_each_final_slash_from_the_api_url: %s",
    async (apiUrl) => {
      const { fetch, getSite } = setup(ok, apiUrl);

      await getSite("alex-and-sam");

      expect(fetch.mock.calls[0][0]).toBe("http://api:3001/internal/sites/alex-and-sam");
    },
  );

  it("keeps_a_result_for_30_seconds", async () => {
    const { clock, fetch, getSite } = setup();
    await getSite("alex-and-sam");

    clock.time = 29_999;
    await expect(getSite("alex-and-sam")).resolves.toEqual(found);
    expect(fetch).toHaveBeenCalledTimes(1);

    clock.time = 30_000;
    await expect(getSite("alex-and-sam")).resolves.toEqual(found);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps_a_missing_result_for_30_seconds", async () => {
    const { clock, fetch, getSite } = setup(notFound);
    await expect(getSite("none-here")).resolves.toEqual({ kind: "missing" });

    clock.time = 29_999;
    await expect(getSite("none-here")).resolves.toEqual({ kind: "missing" });
    expect(fetch).toHaveBeenCalledTimes(1);

    clock.time = 30_000;
    await expect(getSite("none-here")).resolves.toEqual({ kind: "missing" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("shares_one_fetch_between_concurrent_calls", async () => {
    const { fetch, getSite } = setup();

    const results = await Promise.all([getSite("alex-and-sam"), getSite("alex-and-sam")]);

    expect(results).toEqual([found, found]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a thrown error", down],
    ["status 500", respond(JSON.stringify({ ...body, name: "New" }), 500)],
    ["bad JSON", respond("{")],
    ["a body that is null", respond("null")],
    ["a body with no name", respond(JSON.stringify({ ...body, name: undefined }))],
    ["a body with no published_at", respond(JSON.stringify({ ...body, published_at: undefined }))],
    [
      "a body with no security_level",
      respond(JSON.stringify({ ...body, security_level: undefined })),
    ],
  ])("serves_the_old_copy_when_the_api_fails: %s", async (_case, failure) => {
    const { clock, fetch, getSite } = setup();
    await getSite("alex-and-sam");
    fetch.mockImplementation(failure);

    clock.time = 30_000;

    await expect(getSite("alex-and-sam")).resolves.toEqual(found);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("drops_the_old_copy_after_one_hour", async () => {
    const { clock, fetch, getSite } = setup();
    await getSite("alex-and-sam");
    fetch.mockImplementation(down);

    clock.time = 3_599_999;
    await expect(getSite("alex-and-sam")).resolves.toEqual(found);

    // This time is also in the wait after the failed fetch.
    clock.time = 3_600_000;
    await expect(getSite("alex-and-sam")).resolves.toEqual({ kind: "unavailable" });
  });

  it("waits_5_seconds_before_the_next_try", async () => {
    const { clock, fetch, getSite } = setup();
    await getSite("alex-and-sam");
    fetch.mockImplementation(down);
    clock.time = 30_000;
    await getSite("alex-and-sam");

    clock.time = 34_999;
    await expect(getSite("alex-and-sam")).resolves.toEqual(found);
    expect(fetch).toHaveBeenCalledTimes(2);

    clock.time = 35_000;
    await expect(getSite("alex-and-sam")).resolves.toEqual(found);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("replaces_a_copy_with_missing_on_404", async () => {
    const { clock, fetch, getSite } = setup();
    await getSite("alex-and-sam");

    fetch.mockImplementation(notFound);
    clock.time = 30_000;
    await expect(getSite("alex-and-sam")).resolves.toEqual({ kind: "missing" });

    // The old copy must not come back when the API fails.
    fetch.mockImplementation(down);
    clock.time = 60_000;
    await expect(getSite("alex-and-sam")).resolves.toEqual({ kind: "unavailable" });
  });

  it("does_not_keep_unavailable", async () => {
    const { fetch, getSite } = setup(down);

    await expect(getSite("alex-and-sam")).resolves.toEqual({ kind: "unavailable" });
    await expect(getSite("alex-and-sam")).resolves.toEqual({ kind: "unavailable" });

    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("limits_the_number_of_entries", async () => {
    const { fetch, getSite } = setup();
    for (let index = 0; index < 1_001; index += 1) {
      await getSite(`site-${index}`);
    }

    await getSite("site-1");
    await getSite("site-1000");
    expect(fetch).toHaveBeenCalledTimes(1_001);

    await getSite("site-0");
    expect(fetch).toHaveBeenCalledTimes(1_002);
  });

  it("keeps_a_found_copy_when_many_unknown_slugs_arrive", async () => {
    const { clock, fetch, getSite } = setup();
    await getSite("alex-and-sam");
    fetch.mockImplementation(notFound);
    for (let index = 0; index < 1_001; index += 1) {
      await getSite(`unknown-${index}`);
    }

    fetch.mockImplementation(down);
    clock.time = 30_000;

    await expect(getSite("alex-and-sam")).resolves.toEqual(found);
    expect(fetch).toHaveBeenCalledTimes(1_003);
  });

  it("removes_the_oldest_missing_entry_first", async () => {
    const { fetch, getSite } = setup();
    await getSite("alex-and-sam");
    fetch.mockImplementation(notFound);
    for (let index = 0; index < 1_001; index += 1) {
      await getSite(`unknown-${index}`);
    }

    // The limit removed `unknown-0` and `unknown-1`.
    await getSite("unknown-2");
    expect(fetch).toHaveBeenCalledTimes(1_002);
    await getSite("unknown-1");
    expect(fetch).toHaveBeenCalledTimes(1_003);
  });

  it("keeps_the_newest_entry_when_all_other_entries_are_found", async () => {
    const { fetch, getSite } = setup();
    for (let index = 0; index < 1_000; index += 1) {
      await getSite(`site-${index}`);
    }
    fetch.mockImplementation(notFound);
    await getSite("none-here");

    await expect(getSite("none-here")).resolves.toEqual({ kind: "missing" });
    await getSite("site-1");
    expect(fetch).toHaveBeenCalledTimes(1_001);

    // The limit removed the oldest `found` entry.
    await getSite("site-0");
    expect(fetch).toHaveBeenCalledTimes(1_002);
  });

  it("stops_a_slow_fetch", async () => {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    const { fetch, getSite } = setup();
    // This fetch ends only when its signal aborts.
    fetch.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );

    const result = getSite("alex-and-sam");
    expect(timeout).toHaveBeenCalledWith(2_000);
    expect(fetch.mock.calls[0][1]?.signal).toBe(controller.signal);
    controller.abort(new DOMException("The operation timed out.", "TimeoutError"));

    await expect(result).resolves.toEqual({ kind: "unavailable" });
  });

  it.each([
    ["a body with no name", '{"password": "secret"}'],
    // The error message of this parse holds the body text.
    ["bad JSON", '{"password": secret}'],
  ])("does_not_log_the_body: %s", async (_case, text) => {
    const { log, getSite } = setup(respond(text));

    await getSite("alex-and-sam");

    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).not.toContain("secret");
  });
});
