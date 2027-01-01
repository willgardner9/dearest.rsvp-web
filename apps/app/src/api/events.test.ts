import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { WeddingEvent } from "./generated";
import { configureApiClient } from "./clientConfig";
import {
  addEvent,
  applyInvites,
  changeInvites,
  eventKeys,
  invitesOptions,
  removeEvent,
  saveEvent,
} from "./events";

function mockFetch(body: unknown, status = 200) {
  const text = status === 204 ? null : JSON.stringify(body);
  const fetchMock = vi.fn().mockResolvedValue(new Response(text, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const details = { name: "Golf", date: null, start_time: null, place: null, note: null };

const event = (id: string, guest_ids: string[]): WeddingEvent => ({ id, ...details, guest_ids });

const sent = (fetchMock: ReturnType<typeof mockFetch>) => fetchMock.mock.calls[0][0] as Request;

describe("events", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_API_BASE_URL", "http://api.test");
    configureApiClient();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("add_event_posts_the_body", async () => {
    const fetchMock = mockFetch(event("e1", []), 201);
    await addEvent("t1", details);
    expect(sent(fetchMock).url).toBe("http://api.test/tenants/t1/events");
    expect(sent(fetchMock).method).toBe("POST");
    expect(await sent(fetchMock).json()).toEqual(details);
  });

  it("save_event_puts_the_body", async () => {
    const fetchMock = mockFetch(event("e1", []));
    await saveEvent("t1", "e1", details);
    expect(sent(fetchMock).url).toBe("http://api.test/tenants/t1/events/e1");
    expect(sent(fetchMock).method).toBe("PUT");
    expect(await sent(fetchMock).json()).toEqual(details);
  });

  it("delete_event_accepts_an_empty_response", async () => {
    const fetchMock = mockFetch(null, 204);
    await expect(removeEvent("t1", "e1")).resolves.toBeNull();
    expect(sent(fetchMock).url).toBe("http://api.test/tenants/t1/events/e1");
    expect(sent(fetchMock).method).toBe("DELETE");
  });

  it("change_invites_posts_add_and_remove", async () => {
    const fetchMock = mockFetch(event("e1", ["g1"]));
    await changeInvites("t1", "e1", { add: ["g1"], remove: ["g2"] });
    expect(sent(fetchMock).url).toBe("http://api.test/tenants/t1/events/e1/invites");
    expect(sent(fetchMock).method).toBe("POST");
    expect(await sent(fetchMock).json()).toEqual({ add: ["g1"], remove: ["g2"] });
  });

  it("apply_invites_adds_and_removes_for_one_event", () => {
    const events = [event("e1", ["g1", "g2"]), event("e2", ["g1"])];
    const next = applyInvites(events, "e1", { add: ["g2", "g3"], remove: ["g1"] });
    expect(next.map((e) => e.guest_ids)).toEqual([["g2", "g3"], ["g1"]]);
  });

  it("a_failed_change_undoes_only_its_own_ids", async () => {
    // Change A waits for its answer until change B is done.
    let failFirst = () => {};
    const first = new Promise<Response>((resolve) => {
      failFirst = () => resolve(new Response('{"error":"invalid_input"}', { status: 400 }));
    });
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce(new Response(JSON.stringify(event("e1", ["g2"]))));
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient();
    const key = eventKeys.list("t1");
    queryClient.setQueryData(key, [event("e1", [])]);
    const a = new MutationObserver(queryClient, invitesOptions(queryClient, "t1", "e1"));
    const b = new MutationObserver(queryClient, invitesOptions(queryClient, "t1", "e1"));

    const failed = a.mutate({ add: ["g1"], remove: [] });
    await b.mutate({ add: ["g2"], remove: [] });
    failFirst();

    await expect(failed).rejects.toBeDefined();
    expect(queryClient.getQueryData<WeddingEvent[]>(key)?.[0].guest_ids).toEqual(["g2"]);
  });
});
