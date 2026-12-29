import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { configureApiClient } from "./clientConfig";
import { fetchSite, publishSite, saveSiteDraft, saveSiteSettings } from "./sites";

function mockFetch(body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function requestedUrl(fetchMock: ReturnType<typeof mockFetch>): string {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  return (fetchMock.mock.calls[0][0] as Request).url;
}

const site = {
  slug: "alex-and-sam",
  security_level: "open",
  published_at: "2026-11-27T09:00:00Z",
  updated_at: "2026-11-27T09:00:00Z",
};

describe("sites", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_API_BASE_URL", "http://api.test");
    configureApiClient();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("fetch_site_gives_null_before_the_first_save", async () => {
    mockFetch({ site: null });
    await expect(fetchSite("t1")).resolves.toBeNull();
  });

  it("fetch_site_gives_the_site", async () => {
    const fetchMock = mockFetch({ site });
    await expect(fetchSite("t1")).resolves.toEqual(site);
    expect(requestedUrl(fetchMock)).toBe("http://api.test/tenants/t1/site");
  });

  it("save_sends_the_slug", async () => {
    const fetchMock = mockFetch(site);
    await expect(saveSiteSettings("t1", { slug: "alex-and-sam" })).resolves.toEqual(site);
    expect(requestedUrl(fetchMock)).toBe("http://api.test/tenants/t1/site/settings");
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.method).toBe("PUT");
    expect(await request.text()).toBe('{"slug":"alex-and-sam"}');
  });

  it("save_sends_the_password_without_the_slug", async () => {
    const fetchMock = mockFetch(site);
    await saveSiteSettings("t1", { security_level: "password", password: "sunflower" });
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(await request.text()).toBe('{"security_level":"password","password":"sunflower"}');
  });

  it("save_draft_sends_the_version", async () => {
    const versions = { published_at: null, updated_at: "2026-11-28T09:00:00Z" };
    const fetchMock = mockFetch(versions);
    const input = {
      draft: { schemaVersion: 1 as const, pages: [] },
      updated_at: "2026-11-27T09:00:00Z",
    };
    await expect(saveSiteDraft("t1", input)).resolves.toEqual(versions);
    expect(requestedUrl(fetchMock)).toBe("http://api.test/tenants/t1/site/draft");
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.method).toBe("PUT");
    expect(await request.text()).toBe(
      '{"draft":{"schemaVersion":1,"pages":[]},"updated_at":"2026-11-27T09:00:00Z"}',
    );
  });

  it("publish_sends_the_version", async () => {
    const versions = { published_at: "2026-11-28T09:00:00Z", updated_at: "2026-11-28T09:00:00Z" };
    const fetchMock = mockFetch(versions);
    await expect(publishSite("t1", { updated_at: "2026-11-27T09:00:00Z" })).resolves.toEqual(
      versions,
    );
    expect(requestedUrl(fetchMock)).toBe("http://api.test/tenants/t1/site/publish");
    const request = fetchMock.mock.calls[0][0] as Request;
    expect(request.method).toBe("POST");
    expect(await request.text()).toBe('{"updated_at":"2026-11-27T09:00:00Z"}');
  });
});
