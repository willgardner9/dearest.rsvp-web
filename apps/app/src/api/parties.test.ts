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
import { withEdit, withTags } from "../guests/partyForm";
import type { Party, UpdatePartyBody } from "./generated";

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

// Each request gets a new response. The list of the parties is the only `GET`.
function mockApi(list: unknown, saveStatus = 200) {
  const fetchMock = vi.fn().mockImplementation(async (request: Request) => {
    if (request.method === "GET") return new Response(JSON.stringify(list), { status: 200 });
    const text = saveStatus === 204 ? null : JSON.stringify({});
    return new Response(text, { status: saveStatus });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const contact = { email: null, phone: null, tags: [] };
const tbc = { id: "tbc", name: null, ...contact };
const shown: Party = {
  id: "p1",
  name: null,
  tags: [],
  address: null,
  invite_token: "t",
  guests: [
    { id: "john", name: "John", ...contact, plus_ones: [tbc] },
    { id: "amanda", name: "Amanda", ...contact, plus_ones: [] },
  ],
};
// A guest named the plus one after the list loaded.
const onServer: Party = {
  ...shown,
  guests: [{ ...shown.guests[0], plus_ones: [{ ...tbc, name: "Sam" }] }, shown.guests[1]],
};
const saveVariables = { party: shown, change: (body: UpdatePartyBody) => body };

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
    ["save", savePartyOptions, saveVariables],
    ["delete", removePartyOptions, "p1"],
  ])("a_party_%s_loads_the_events_again", async (_, options, variables) => {
    mockApi([shown]);
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const observer = new MutationObserver(queryClient, options(queryClient, "t1") as never);
    await observer.mutate(variables as never);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: eventKeys.list("t1") });
  });

  // A different member can change the party. The next save then needs the new list.
  it.each([
    ["save", savePartyOptions, saveVariables],
    ["delete", removePartyOptions, "p1"],
  ])("a_failed_%s_loads_the_list_again", async (_, options, variables) => {
    mockApi([shown], 400);
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const observer = new MutationObserver(queryClient, options(queryClient, "t1") as never);
    await expect(observer.mutate(variables as never)).rejects.toBeDefined();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: partyKeys.list("t1") });
  });

  describe("a save", () => {
    const none = { name: "", email: "", phone: "", tags: [] };
    const noParty = { name: "", tags: [], address: "" };
    const edit = (changes: object) => (body: UpdatePartyBody) =>
      withEdit(body, "tbc", { guest: none }, { guest: { ...none, ...changes }, party: noParty });

    // The cache has the old list.
    async function save(change: (body: UpdatePartyBody) => UpdatePartyBody, list = [onServer]) {
      const fetchMock = mockApi(list);
      const queryClient = new QueryClient();
      queryClient.setQueryData(partyKeys.list("t1"), [shown]);
      const options = savePartyOptions(queryClient, "t1");
      await new MutationObserver(queryClient, options).mutate({ party: shown, change });
      const requests = fetchMock.mock.calls.map(([request]) => request as Request);
      const put = requests.find((request) => request.method === "PUT")!;
      expect(put.url).toBe("http://api.test/tenants/t1/parties/p1");
      return (await put.json()) as UpdatePartyBody;
    }

    it("keeps_a_new_name_with_a_tag_change_on_a_different_person", async () => {
      const body = await save((old) => withTags(old, "amanda", ["uni"]));
      expect(body.guests[0].plus_ones[0].name).toBe("Sam");
      expect(body.guests[1].tags).toEqual(["uni"]);
    });

    it("keeps_a_new_name_with_an_edit_of_the_email_of_the_plus_one", async () => {
      const body = await save(edit({ email: "s@x.com" }));
      expect(body.guests[0].plus_ones[0]).toMatchObject({ name: "Sam", email: "s@x.com" });
    });

    it("sends_the_name_that_the_user_typed", async () => {
      const body = await save(edit({ name: "Alex" }));
      expect(body.guests[0].plus_ones[0].name).toBe("Alex");
    });

    // The API then gives its usual error.
    it("uses_the_shown_party_if_the_list_does_not_have_it", async () => {
      const body = await save((old) => withTags(old, "amanda", ["uni"]), []);
      expect(body.guests[0].plus_ones[0].name).toBeNull();
      expect(body.guests[1].tags).toEqual(["uni"]);
    });

    it("fails_and_sends_no_change_if_the_list_does_not_load", async () => {
      const fetchMock = mockFetch({ error: "internal" }, 500);
      const queryClient = new QueryClient();
      const options = savePartyOptions(queryClient, "t1");
      const observer = new MutationObserver(queryClient, options);
      await expect(observer.mutate(saveVariables)).rejects.toMatchObject({ status: 500 });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });
});
