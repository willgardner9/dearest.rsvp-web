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
import { partyKeys } from "./parties";

function mockFetch(body: unknown, status = 200) {
  const text = status === 204 ? null : JSON.stringify(body);
  const fetchMock = vi.fn().mockResolvedValue(new Response(text, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const details = {
  name: "Golf",
  date: null,
  start_time: null,
  place: null,
  note: null,
  time_zone: "UTC",
  questions: [],
};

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
    // Change A waits for its answer while change B starts.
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
    const saved = b.mutate({ add: ["g2"], remove: [] });
    failFirst();
    await saved;

    await expect(failed).rejects.toBeDefined();
    expect(queryClient.getQueryData<WeddingEvent[]>(key)?.[0].guest_ids).toEqual(["g2"]);
  });

  // Two clicks on one box must reach the API in the order of the clicks.
  it("a_second_change_waits_for_the_first", async () => {
    let answerFirst = () => {};
    const first = new Promise<Response>((resolve) => {
      answerFirst = () => resolve(new Response(JSON.stringify(event("e1", ["g1"]))));
    });
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce(new Response(JSON.stringify(event("e1", []))));
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient();
    const key = eventKeys.list("t1");
    queryClient.setQueryData(key, [event("e1", [])]);
    const a = new MutationObserver(queryClient, invitesOptions(queryClient, "t1", "e1"));
    const b = new MutationObserver(queryClient, invitesOptions(queryClient, "t1", "e1"));

    const on = a.mutate({ add: ["g1"], remove: [] });
    const off = b.mutate({ add: [], remove: ["g1"] });
    await new Promise((resolve) => setTimeout(resolve, 20));

    // The page shows both clicks, and only the first request is on its way.
    expect(queryClient.getQueryData<WeddingEvent[]>(key)?.[0].guest_ids).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    answerFirst();
    await Promise.all([on, off]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // A different member can remove a guest. The page then needs the new guest list.
  it("a_failed_change_loads_the_guest_list_again", async () => {
    mockFetch({ error: "invalid_input" }, 400);
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const observer = new MutationObserver(queryClient, invitesOptions(queryClient, "t1", "e1"));
    await expect(observer.mutate({ add: ["g1"], remove: [] })).rejects.toBeDefined();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: partyKeys.list("t1") });
  });
});
