import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { configureApiClient } from "./clientConfig";
import { saveTenant } from "./tenants";

function mockFetch(body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const tenant = { id: "t1", name: "Alex & Sam", wedding_date: "2027-06-12" };

describe("tenants", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_API_BASE_URL", "http://api.test");
    configureApiClient();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("save_sends_the_name_and_the_date", async () => {
    const fetchMock = mockFetch(tenant);
    await expect(
      saveTenant("t1", { name: "Alex & Sam", wedding_date: "2027-06-12" }),
    ).resolves.toEqual(tenant);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.url).toBe("http://api.test/tenants/t1");
    expect(request.method).toBe("PUT");
    expect(await request.text()).toBe('{"name":"Alex & Sam","wedding_date":"2027-06-12"}');
  });

  it("save_sends_null_for_no_date", async () => {
    const fetchMock = mockFetch({ ...tenant, wedding_date: null });
    await saveTenant("t1", { name: "Alex & Sam", wedding_date: null });
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(await request.text()).toBe('{"name":"Alex & Sam","wedding_date":null}');
  });
});
