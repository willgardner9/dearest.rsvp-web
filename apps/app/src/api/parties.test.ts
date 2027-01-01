import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { configureApiClient } from "./clientConfig";
import { eventKeys } from "./events";
import { QueryClient, MutationObserver } from "@tanstack/react-query";
import {
  addParties,
  partyKeys,
  removeParty,
  addPartiesOptions,
  removePartyOptions,
  saveParty,
  savePartyOptions,
} from "./parties";

function mockFetch(body: unknown, status = 200) {
  const text = status === 204 ? null : JSON.stringify(body);
  const fetchMock = vi.fn().mockResolvedValue(new Response(text, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const guest = (name: string, email: string | null = null) => ({
  name,
  email,
  phone: null,
  tags: [],
  plus_ones: [],
});

const parties = [
  { name: null, tags: [], address: null, guests: [guest("John", "john@x.com")] },
  { name: "The Patels", tags: ["family"], address: null, guests: [guest("Priya")] },
];

describe("parties", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_API_BASE_URL", "http://api.test");
    configureApiClient();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("add_sends_all_parties_in_one_request", async () => {
    const fetchMock = mockFetch([], 201);
    await addParties("t1", parties);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.url).toBe("http://api.test/tenants/t1/parties");
    expect(request.method).toBe("POST");
    expect(await request.json()).toEqual({ parties });
  });

  it("save_sends_the_address_and_the_guests", async () => {
    const body = {
      name: null,
      tags: [],
      address: "1 High Street",
      guests: [{ id: "g1", ...guest("John") }],
    };
    const fetchMock = mockFetch({ id: "p1", ...body });
    await saveParty("t1", "p1", body);
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.url).toBe("http://api.test/tenants/t1/parties/p1");
    expect(request.method).toBe("PUT");
    expect(await request.json()).toEqual(body);
  });

  it("delete_accepts_an_empty_response", async () => {
    const fetchMock = mockFetch(null, 204);
    await expect(removeParty("t1", "p1")).resolves.toBeNull();
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.url).toBe("http://api.test/tenants/t1/parties/p1");
    expect(request.method).toBe("DELETE");
  });

  // The API removes the invites of a removed guest and copies invites to a new plus one.
  it.each([
    ["add", addPartiesOptions, []],
    ["save", savePartyOptions, { partyId: "p1", body: {} }],
    ["delete", removePartyOptions, "p1"],
  ])("a_party_%s_loads_the_events_again", async (_, options, variables) => {
    mockFetch({}, 200);
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const observer = new MutationObserver(queryClient, options(queryClient, "t1") as never);
    await observer.mutate(variables as never);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: eventKeys.list("t1") });
  });

  // A different member can change the party. The next save then needs the new list.
  it.each([
    ["save", savePartyOptions, { partyId: "p1", body: {} }],
    ["delete", removePartyOptions, "p1"],
  ])("a_failed_%s_loads_the_list_again", async (_, options, variables) => {
    mockFetch({ error: "invalid_input" }, 400);
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const observer = new MutationObserver(queryClient, options(queryClient, "t1") as never);
    await expect(observer.mutate(variables as never)).rejects.toBeDefined();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: partyKeys.list("t1") });
  });
});
