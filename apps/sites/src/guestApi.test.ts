import { describe, expect, it, vi } from "vite-plus/test";
import { createGuestApi, type SaveBody } from "./guestApi";

const PARTY = {
  id: "p1",
  guests: [{ id: "g1", name: "John Smith", plus_ones: [{ id: "g2", name: "Mary Jones" }] }],
};
const RSVP = {
  party_id: "p1",
  names: ["John Smith"],
  events: [
    {
      id: "e1",
      name: "Ceremony",
      date: "2027-06-12",
      start_time: "14:00",
      time_zone: "Europe/London",
      place: null,
      note: "Come early.",
      people: [{ guest_id: "g2", name: null, plus_one_of: "John Smith", attending: null }],
    },
  ],
};
const MAPPED = {
  partyId: "p1",
  names: ["John Smith"],
  events: [
    {
      id: "e1",
      name: "Ceremony",
      date: "2027-06-12",
      startTime: "14:00",
      timeZone: "Europe/London",
      place: null,
      note: "Come early.",
      people: [{ guestId: "g2", name: null, plusOneOf: "John Smith", attending: null }],
    },
  ],
};
const BODY: SaveBody = {
  replies: [{ event_id: "e1", guest_id: "g1", attending: true }],
  plus_one_names: [
    { guest_id: "g2", name: "Mary Jones" },
    { guest_id: "g3", name: null },
  ],
};

const json = (body: unknown, status = 200) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

function setup(response: () => Response = () => json(PARTY)) {
  const request = vi.fn<typeof fetch>(async () => response());
  const log = vi.fn<(message: string) => void>();
  const api = createGuestApi({ apiUrl: "http://api:3001/", fetch: request, log });
  return { api, request, log };
}

type Api = ReturnType<typeof setup>["api"];
const calls: [string, (api: Api) => Promise<{ kind: string }>][] = [
  ["partyByToken", (api) => api.partyByToken("alex-and-sam", "secret-token")],
  ["partiesByName", (api) => api.partiesByName("alex-and-sam", "John Smith")],
  ["readRsvp", (api) => api.readRsvp("alex-and-sam", "p1")],
  ["saveRsvp", (api) => api.saveRsvp("alex-and-sam", "p1", BODY)],
];

describe("createGuestApi", () => {
  it("gets_the_party_of_a_token_with_the_names_of_the_guests_only", async () => {
    const { api, request } = setup();

    const result = await api.partyByToken("a/b", "c?d");

    expect(result).toEqual({ kind: "ok", value: { id: "p1", names: ["John Smith"] } });
    expect(request.mock.calls[0]![0]).toBe("http://api:3001/internal/sites/a%2Fb/invites/c%3Fd");
  });

  it("sends_a_name_in_the_body_and_not_in_the_address", async () => {
    const { api, request } = setup(() => json([PARTY]));

    const result = await api.partiesByName("alex-and-sam", "John Smith");

    expect(result).toEqual({ kind: "ok", value: [{ id: "p1", names: ["John Smith"] }] });
    const [url, init] = request.mock.calls[0]!;
    expect(url).toBe("http://api:3001/internal/sites/alex-and-sam/party-lookup");
    expect(init).toMatchObject({ method: "POST", body: '{"name":"John Smith"}' });
    expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
  });

  it("reads_the_rsvp_of_a_party", async () => {
    const { api, request } = setup(() => json(RSVP));

    const result = await api.readRsvp("alex-and-sam", "p/1");

    expect(result).toEqual({ kind: "ok", value: MAPPED });
    expect(request.mock.calls[0]![0]).toBe(
      "http://api:3001/internal/sites/alex-and-sam/parties/p%2F1/rsvp",
    );
  });

  // The API removes a name with a blank text. It does not accept `null`.
  it("saves_the_rsvp_and_sends_a_blank_text_for_no_name", async () => {
    const { api, request } = setup(() => json(RSVP));

    const result = await api.saveRsvp("alex-and-sam", "p1", BODY);

    expect(result).toEqual({ kind: "ok", value: MAPPED });
    const [url, init] = request.mock.calls[0]!;
    expect(url).toBe("http://api:3001/internal/sites/alex-and-sam/parties/p1/rsvp");
    expect(init?.method).toBe("PUT");
    expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
    expect(JSON.parse(init?.body as string)).toEqual({
      replies: BODY.replies,
      plus_one_names: [
        { guest_id: "g2", name: "Mary Jones" },
        { guest_id: "g3", name: "" },
      ],
    });
  });

  it("does_not_keep_a_result", async () => {
    const { api, request } = setup();

    await api.partyByToken("alex-and-sam", "t");
    await api.partyByToken("alex-and-sam", "t");

    expect(request).toHaveBeenCalledTimes(2);
  });

  it.each(calls)("gives_missing_for_404: %s", async (_name, call) => {
    const { api, log } = setup(() => json("", 404));

    expect(await call(api)).toEqual({ kind: "missing" });
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    [409, "changed"],
    [400, "rejected"],
    [500, "unavailable"],
  ])("gives_a_save_status %s as %s", async (status, kind) => {
    const { api, log } = setup(() => json("", status));

    expect(await api.saveRsvp("alex-and-sam", "p1", BODY)).toEqual({ kind });
    expect(log.mock.calls).toEqual([[`sites: a call to the API failed (status ${status})`]]);
  });

  it.each(calls.slice(0, 3))("gives_unavailable_for_other_statuses: %s", async (_name, call) => {
    for (const status of [400, 409, 500, 201]) {
      const { api } = setup(() => json("[]", status));

      expect(await call(api), String(status)).toEqual({ kind: "unavailable" });
    }
  });

  it.each(calls)("gives_unavailable_for_a_bad_body: %s", async (_name, call) => {
    // The error message of the parse of the second body holds the body text.
    for (const body of ['{"id": 1}', "secret-token John Smith"]) {
      const { api, log } = setup(() => json(body));

      expect(await call(api), body).toEqual({ kind: "unavailable" });
      expect(log).toHaveBeenCalledTimes(1);
      expect(log.mock.calls[0]![0]).not.toMatch(/John|secret/);
    }
  });

  it.each(calls)("stops_a_slow_call_and_logs_only_the_error_name: %s", async (_name, call) => {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    const { api, request, log } = setup();
    // This fetch ends only when its signal aborts.
    request.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );

    const result = call(api);
    expect(timeout).toHaveBeenCalledWith(2_000);
    controller.abort(new DOMException("secret-token John Smith", "TimeoutError"));

    expect(await result).toEqual({ kind: "unavailable" });
    expect(log.mock.calls).toEqual([["sites: a call to the API failed (TimeoutError)"]]);
    timeout.mockRestore();
  });
});
