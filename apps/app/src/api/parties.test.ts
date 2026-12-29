import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { configureApiClient } from "./clientConfig";
import { addParties, removeParty, saveParty } from "./parties";

function mockFetch(body: unknown, status = 200) {
  const text = status === 204 ? null : JSON.stringify(body);
  const fetchMock = vi.fn().mockResolvedValue(new Response(text, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const parties = [
  {
    address: null,
    guests: [{ name: "John", email: "john@x.com", phone: null }],
  },
  { address: null, guests: [{ name: "Priya", email: null, phone: null }] },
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
      address: "1 High Street",
      guests: [{ id: "g1", name: "John", email: null, phone: null }],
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
});
