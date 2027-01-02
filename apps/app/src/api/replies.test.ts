import { MutationObserver, QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { configureApiClient } from "./clientConfig";
import { eventKeys, eventsOptions, invitesOptions, removeEventOptions } from "./events";
import { partiesOptions } from "./parties";
import { repliesOptions } from "./replies";

const reply = {
  guest_id: "g1",
  attending: true,
  updated_at: "2027-01-02T10:00:00Z",
  answers: {},
};

// A new response for each call, because a body is read one time.
function mockFetch(body: unknown) {
  const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify(body)));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

// The same default as the app.
const client = () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });

describe("replies", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_API_BASE_URL", "http://api.test");
    configureApiClient();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("the_query_gets_the_replies_of_the_event", async () => {
    const fetchMock = mockFetch([reply]);
    await expect(client().fetchQuery(repliesOptions("t1", "e1"))).resolves.toEqual([reply]);
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.url).toBe("http://api.test/tenants/t1/events/e1/replies");
    expect(repliesOptions("t1", "e1").queryKey).toEqual([
      "tenants",
      "t1",
      "events",
      "e1",
      "replies",
    ]);
  });

  // A guest can reply while the page is open. `fetchQuery` loads only old data.
  it.each([
    ["replies", (c: QueryClient) => c.fetchQuery(repliesOptions("t1", "e1"))],
    // A guest can give the name of a plus one with the reply.
    ["parties_of_the_tab", (c: QueryClient) => c.fetchQuery(partiesOptions("t1", { fresh: true }))],
    // A different member can change the questions while the page is open.
    ["events_of_the_tab", (c: QueryClient) => c.fetchQuery(eventsOptions("t1", { fresh: true }))],
  ])("%s_load_again_at_each_use", async (_, load) => {
    const fetchMock = mockFetch([]);
    const queryClient = client();
    await load(queryClient);
    await load(queryClient);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // The other pages keep the events for the usual time.
  it("events_without_fresh_do_not_load_again", async () => {
    const fetchMock = mockFetch([]);
    const queryClient = client();
    await queryClient.fetchQuery(eventsOptions("t1"));
    await queryClient.fetchQuery(eventsOptions("t1"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("a_change_of_invites_makes_the_replies_of_the_event_old", async () => {
    mockFetch({ id: "e1", guest_ids: [] });
    const queryClient = client();
    const { queryKey } = repliesOptions("t1", "e1");
    queryClient.setQueryData(queryKey, [reply]);
    const observer = new MutationObserver(queryClient, invitesOptions(queryClient, "t1", "e1"));
    await observer.mutate({ add: [], remove: ["g1"] });
    expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
  });

  // The API has no replies for a deleted event. A load would give an error and delay the
  // close of the drawer.
  it("a_delete_of_an_event_does_not_load_its_replies", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = client();
    queryClient.setQueryData(eventKeys.list("t1"), []);
    const load = vi.fn().mockResolvedValue([]);
    const observer = new QueryObserver(queryClient, {
      ...repliesOptions("t1", "e1"),
      queryFn: load,
    });
    const stop = observer.subscribe(() => {});
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await new MutationObserver(queryClient, removeEventOptions(queryClient, "t1")).mutate("e1");
    expect(load).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryState(eventKeys.list("t1"))?.isInvalidated).toBe(true);
    stop();
  });
});
