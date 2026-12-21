# Site on the Internet (Guest Sites Slice 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A couple sets a slug in the builder, and `dearest.rsvp/to/<slug>` shows the names of the couple.

**Architecture:** The API gets a `sites` table, two member endpoints and one internal endpoint on a second port. A new workspace, `apps/sites`, is a Hono server that reads the internal endpoint, caches the result and renders HTML with React. CI builds a second image, and Traefik in Dokploy sends `dearest.rsvp/to/` to it.

**Tech Stack:** Rust 2024, axum 0.8, SeaORM 2, Postgres 18, utoipa. Node 24, yarn 4.18.1, Vite+ 1.0.0, TypeScript 7.0.2, React 19.3.1, Hono 4.13.23, `@hono/node-server` 2.1.11, Mantine 9.8.0, GitHub Actions, Docker.

**Spec:** `docs/superpowers/specs/2026-11-26-guest-sites-design.md` (in `dearest.rsvp-web`). Read "Security stance", "Data and API", "Guest site", "Routing and deploy" and slice 1 in "Delivery slices".

**Repositories:** Tasks 1 and 2 change `../dearest.rsvp-api`. Tasks 3 to 7 change `dearest.rsvp-web`.

## Decisions in this plan

The spec leaves these points open, or this plan changes the spec. Check them before the work starts.

1. The API makes the `sites` row at the first slug save. The API publishes the default document at the same time. Slice 1 has no "Publish" button, so the site must be live after this save.
2. The API does not make a default slug. The builder fills the slug field from the wedding name.
3. A slug has 3 to 63 characters: `a-z`, `0-9` and single hyphens between them.
4. The Traefik rule uses the path `/to/`, not `/to`. The rule `PathPrefix(/to)` also matches `/tos` on the marketing site.
5. The ETag uses `published_at`, and also the names and the server build. An ETag from `published_at` only keeps old HTML in the browser after a deploy.
6. If the API fails, `sites` shows its last copy of a page for 1 hour at most.
7. `sites` returns `404` for a site that is not `open`. The password gate comes in slice 6.
8. `GET /tenants/{id}/site` does not return the draft yet. Slice 2 adds it.
9. The settings body has only `slug`. Slice 6 adds the security level and the password.

## Global Constraints

- Spec result for this slice: "The couple sets a slug in the builder. `dearest.rsvp/to/<slug>` shows the couple's names from a default document."
- Do not make `packages/blocks`, Text blocks, draft save, publish, preview, pages, themes, the password gate or Open Graph tags. Do not add `tenants.wedding_date`.
- A guest page ships 0 KB of JavaScript. Guests do not download Mantine or builder code.
- Assets of `sites` have the path `/to/_assets/` and the header `public, max-age=31536000, immutable`.
- A page of an open site has the header `Cache-Control: no-cache` and an ETag.
- `sites` keeps a site in memory for 30 seconds.
- The internal routes run only on the internal port, `3001`. They are not on the public port and not in the OpenAPI spec.
- No shared secret between `sites` and the API.
- Do not write a site password or a response body of the internal endpoint to a log.
- The web image name stays `ghcr.io/${{ github.repository }}`. The new image name is `ghcr.io/${{ github.repository }}/sites`.
- The builder shows this warning at the slug field: "Links you already sent will stop working."
- In each repository, make a branch `feat/guest-sites-slice-1` from the latest `origin/main`. Make one pull request in each repository.
- Merge and deploy the API pull request first. Then merge the web pull request soon. After the API deploys, `yarn typecheck` on web `main` fails until the web change merges, because of the new error code.
- Before each commit, run `cargo fmt --all` (API) or `yarn fmt` (web).
- API tests need Postgres: `docker compose up -d db`.

## Facts from a trial run (2026-11-27)

A trial used the installed Vite+ and React in a scratch folder. It did not install Hono.

- `vp build` with the input `src/styles.css` makes a hashed CSS file and a manifest. The manifest key is `src/styles.css`, and its `file` field has the file name.
- `vp build --ssr <entry>` with `ssr.noExternal: true` makes one `server.mjs` file. It runs with no `node_modules`.
- `renderToReadableStream` from `react-dom/server` works in Node 24. It adds `<!DOCTYPE html>` and escapes text.

## Review Focus

1. **A guest types or pastes a different form of the URL.** Capital letters redirect to the lower case address, and a final `/` works. Test: Task 4.
2. **The API restarts while guests open the site.** Guests see the last copy. With no copy, they see a clear "try again" page, not a stack trace. Test: Task 3.
3. **`sites` deploys while a browser holds an old page.** The browser gets the new HTML, not a `304` that points to a deleted CSS file. Test: Task 4.
4. **A `main` run fails or is cancelled, and the next push changes only documents.** CI still builds the image that did not deploy. Test: Task 5.
5. **The route takes marketing site paths.** `dearest.rsvp/tos` must not go to `sites`. Check: "Rollout", step 7.

---

### Task 1: The `sites` table and the member endpoints (API)

**Files:**

- Create: `migration/src/m20261127_000001_create_sites_table.rs`, `src/entities/sites.rs`, `src/sites.rs`, `tests/sites.rs`
- Modify: `migration/src/lib.rs`, `src/entities/mod.rs`, `src/entities/prelude.rs`, `src/entities/tenants.rs` (relation), `src/lib.rs`, `src/openapi.rs`, `src/dto.rs`, `src/error.rs`, `tests/response_shapes.rs`, `README.md`

**Interfaces:**

- Produces:
  - `entities::sites::SecurityLevel { Open, Password, Pin }`: `DeriveActiveEnum` with string values `open`, `password`, `pin`. It also derives `Serialize` (lower case) and `ToSchema`.
  - `dto::Site { slug: String, security_level: SecurityLevel, updated_at: DateTime<FixedOffset>, published_at: Option<DateTime<FixedOffset>> }`. `published_at` is required and nullable in the spec.
  - `dto::SiteState { site: Option<Site> }`. `site` is required and nullable.
  - `GET /tenants/{tenant_id}/site`, operation `getSite`, returns `200 SiteState`.
  - `PUT /tenants/{tenant_id}/site/settings`, operation `updateSiteSettings`, body `SiteSettingsBody { slug: String }`, returns `200 Site`, `400 invalid_input` or `409 slug_taken`.
  - `AppError::SlugTaken`, wire code `slug_taken`, status `409`.
  - `pub fn normalize_slug(input: &str) -> AppResult<String>`, `pub fn default_document() -> serde_json::Value` and `pub fn tenant_routes() -> OpenApiRouter<AppState>` in `src/sites.rs`.

The migration SQL:

```sql
CREATE TABLE sites (
    tenant_id uuid PRIMARY KEY REFERENCES tenants (id) ON DELETE CASCADE,
    slug text NOT NULL UNIQUE,
    draft jsonb NOT NULL,
    published jsonb,
    security_level text NOT NULL DEFAULT 'open'
        CHECK (security_level IN ('open', 'password', 'pin')),
    password text,
    updated_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz
);
```

`default_document()` returns this shape. The two page IDs are new UUID v7 strings at each call. The gate slug starts with `_`, so it cannot collide with a page slug of a couple, which cannot start with `_`.

```json
{
  "schemaVersion": 1,
  "theme": { "preset": "classic", "overrides": {} },
  "pages": [
    { "id": "<uuid>", "kind": "gate", "slug": "_gate", "title": "Welcome", "blocks": [] },
    { "id": "<uuid>", "kind": "page", "slug": "", "title": "Home", "blocks": [] }
  ]
}
```

- [ ] **Step 1: Write the failing tests**

Add unit tests in `src/sites.rs`:

- `normalize_slug_trims_and_lowercases`: `" Alex-And-Sam "` gives `"alex-and-sam"`.
- `normalize_slug_accepts_limits`: `"abc"`, `"a".repeat(63)`, `"2027-wedding"`.
- `normalize_slug_rejects_bad_input`: `""`, `"ab"`, `"a".repeat(64)`, `"-abc"`, `"abc-"`, `"a--b"`, `"a_b"`, `"a b"`, `"alex&sam"`, `"zoë-sam"`, `"_assets"`, `"a/b"`. Each gives `AppError::InvalidInput`.
- `default_document_has_one_gate_and_one_home_page`: `schemaVersion == 1`, the kinds are `["gate", "page"]`, the gate slug is `"_gate"`, the home slug is `""`, and the two IDs are different.

Add integration tests in `tests/sites.rs`:

| Test                                           | Assert                                                                                                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `site_is_null_before_the_first_save`           | `200`, body `{"site": null}`                                                                                                                    |
| `first_save_publishes_the_default_document`    | `PUT` `alex-and-sam` gives `200`, `security_level` `open`, a `published_at` date. In the database, `published == draft` and `password` is null. |
| `taken_slug_gives_409`                         | A second wedding sends the same slug in capital letters. `409`, body `{"error": "slug_taken"}`. It has no row.                                  |
| `same_slug_again_is_ok`                        | The same wedding saves the same slug two times. Both give `200`.                                                                                |
| `slug_change_keeps_the_document_and_the_dates` | `updated_at`, `published_at`, `draft` and `published` do not change.                                                                            |
| `two_first_saves_at_once_make_one_row`         | `tokio::join!` of two slugs for one wedding. Both give `200`. One row.                                                                          |
| `two_weddings_race_for_one_slug`               | `tokio::join!`. One `200` and one `409`. No `500`.                                                                                              |
| `invalid_slug_gives_400`                       | `a_b` gives `400 invalid_input`. No row.                                                                                                        |
| `non_member_gets_404_on_site_routes`           | `GET` and `PUT` give `404 not_found`. No row.                                                                                                   |
| `unverified_user_gets_403_on_site_routes`      | `403 email_not_verified`                                                                                                                        |

In `tests/response_shapes.rs`, add `get_site_body` and `update_site_settings_body`. Each asserts the whole JSON body: `{"site": {"slug", "security_level", "updated_at", "published_at"}}` and the inner object.

In `src/openapi.rs`, add the two routes to `spec_lists_every_route`, add `getSite` and `updateSiteSettings` to `operation_ids_are_unique_and_named`, and add `site_state_site_is_required_and_nullable`. In `src/error.rs`, add `(AppError::SlugTaken, "slug_taken")` to the wire test.

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `cargo test --workspace`
Expected: FAIL. The compiler does not find `crate::sites` and `AppError::SlugTaken`.

- [ ] **Step 3: Write the migration, the entity and the endpoints**

`updateSiteSettings` is one upsert: `ON CONFLICT (tenant_id) DO UPDATE SET slug`. The insert sets `draft`, `published`, `updated_at` and `published_at`. The update changes only `slug`: `updated_at` is the time of the last draft save, and slice 2 uses it for a conflict check. Map `SqlErr::UniqueConstraintViolation` to `SlugTaken`, as `src/auth/handlers.rs` does for the email.

Write the `utoipa::path` block with each status, as in `src/tenants.rs`. Merge `sites::tenant_routes()` into the `/tenants` router in `src/openapi.rs`.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `cargo test --workspace && cargo clippy --workspace --all-targets -- -D warnings`
Expected: PASS, with no warning.

- [ ] **Step 5: Add the two routes to the API table and `src/sites.rs` to "Layout" in `README.md`. Commit.**

```bash
cargo fmt --all && git add migration src tests README.md && git commit -m "feat: add the sites table and the site settings endpoints"
```

---

### Task 2: The internal port (API)

**Files:**

- Create: `src/internal.rs`, `tests/internal.rs`
- Modify: `src/config.rs`, `src/lib.rs`, `src/main.rs`, `tests/common/mod.rs`, `docker-compose.yml`, `.env.example`, `README.md`

**Interfaces:**

- Consumes: `entities::sites` from Task 1.
- Produces:
  - `Config.internal_bind_addr: SocketAddr` from `INTERNAL_BIND_ADDR`, default `0.0.0.0:3001`.
  - `pub fn app(state: AppState) -> axum::Router` in `src/internal.rs`. It has no session layer and no CORS layer.
  - `GET /internal/sites/{slug}` returns `200` with this body. It returns `404 {"error":"not_found"}` for an unknown slug and for a site with `published` null.

```json
{
  "document": { "schemaVersion": 1, "theme": {}, "pages": [] },
  "published_at": "2026-11-27T10:00:00Z",
  "security_level": "open",
  "password": null,
  "name": "Alex & Sam"
}
```

- [ ] **Step 1: Write the failing tests**

In `src/config.rs`, add `uses_default_internal_bind_addr`, `reads_internal_bind_addr` (`127.0.0.1:9001`) and `rejects_invalid_internal_bind_addr` (`not-an-address`).

In `tests/common/mod.rs`, add `pub internal: Router` to `TestApp`, add `pub async fn internal_get(&self, path: &str) -> TestResponse`, and set `internal_bind_addr` in `test_config()`.

In `tests/internal.rs`:

| Test                                           | Assert                                                                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `published_site_body`                          | The whole body. `name` is `Alex & Sam`, `security_level` is `open`, `password` is null, and `document` equals the stored `published` value. |
| `returns_the_published_document_not_the_draft` | Change `draft` with SQL. The response does not change.                                                                                      |
| `unknown_slug_gives_404`                       | `404 not_found`                                                                                                                             |
| `unpublished_site_gives_404`                   | Set `published = NULL` with SQL. `404`.                                                                                                     |
| `old_slug_gives_404_after_a_change`            | The old slug gives `404`. The new slug gives `200`.                                                                                         |
| `public_app_has_no_internal_route`             | `app.request(GET, "/internal/sites/alex-and-sam")` gives `404`, with and without a session cookie.                                          |
| `internal_app_has_no_public_route`             | `internal_get("/health")` gives `404`.                                                                                                      |

In `src/openapi.rs`, add `spec_has_no_internal_path`: no path starts with `/internal`.

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `cargo test --workspace`
Expected: FAIL. There is no field `internal_bind_addr`.

- [ ] **Step 3: Write the internal router and the second listener**

In `src/main.rs`, bind both listeners before the server starts, so a used port stops the start. Serve both with `tokio::try_join!`. The public server keeps `shutdown_signal(cancel)`. The internal server stops on `cancel.clone().cancelled_owned()`. Log the route template only, with the same `TraceLayer` rule as `app()`.

- [ ] **Step 4: Update the local setup and the README**

- `docker-compose.yml`: add `INTERNAL_BIND_ADDR: 0.0.0.0:3001` and the port `"127.0.0.1:${INTERNAL_PORT:-3001}:3001"`.
- `.env.example`: add `INTERNAL_BIND_ADDR=127.0.0.1:3001`. An API that runs on the host then keeps the internal port local.
- `README.md`: add `INTERNAL_BIND_ADDR` and `INTERNAL_PORT` to the table. Change the `API_PORT=3001` example to `API_PORT=3002`, because the internal port uses 3001. Say that the internal port must not have a domain or a published port in production, because its response holds the password and the gated pages.

- [ ] **Step 5: Run the tests and a real request**

Run: `cargo test --workspace && cargo clippy --workspace --all-targets -- -D warnings`
Expected: PASS.

Run: `docker compose up --build -d`, then `curl -i localhost:3001/internal/sites/none` and `curl -i localhost:3000/internal/sites/none`.
Expected: the first gives `404` with `{"error":"not_found"}`. The second gives `404` with an empty body.

- [ ] **Step 6: Commit, push and open the API pull request**

```bash
cargo fmt --all && git add -A src tests docker-compose.yml .env.example README.md && git commit -m "feat: serve the published site on an internal port"
```

---

### Task 3: `apps/sites`: the site source (web)

**Files:**

- Create: `apps/sites/package.json`, `apps/sites/tsconfig.json`, `apps/sites/vite.config.ts`, `apps/sites/src/siteSource.ts`, `apps/sites/src/siteSource.test.ts`
- Modify: `yarn.lock`

**Interfaces:**

- Consumes: the internal endpoint body from Task 2.
- Produces, in `src/siteSource.ts`:

```ts
export type PublishedSite = {
  name: string;
  publishedAt: string;
  securityLevel: string;
  password: string | null;
  document: unknown;
};
export type SiteResult =
  { kind: "found"; site: PublishedSite } | { kind: "missing" } | { kind: "unavailable" };
export type SiteSource = (slug: string) => Promise<SiteResult>;
export function createSiteSource(options: {
  apiUrl: string;
  fetch?: typeof fetch;
  now?: () => number;
  log?: (message: string) => void;
}): SiteSource;
```

The rules. Export each number as a constant.

| Rule                                                                          | Value     |
| ----------------------------------------------------------------------------- | --------- |
| `TTL_MS`: keep a `found` or `missing` result                                  | 30 000    |
| `STALE_MS`: if a fetch fails, return a `found` copy that is younger than this | 3 600 000 |
| `RETRY_MS`: after a failed fetch with a copy, do not fetch again              | 5 000     |
| `TIMEOUT_MS`: stop a fetch                                                    | 2 000     |
| `MAX_ENTRIES`: remove the oldest entry above this number                      | 1 000     |

A fetch fails on a network error, a timeout, a status that is not `200` or `404`, or a body with no `name`, `published_at` or `security_level` string. With no usable copy, the result is `unavailable`, and the source does not keep it. Two calls for one slug at the same time share one fetch.

- [ ] **Step 1: Make the workspace**

`apps/sites/package.json`: name `@dearest/sites`, `private`, `"type": "module"`, and these scripts:

| Script      | Command                                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------------------------- |
| `build`     | `tsc && vp build && vp build --ssr src/server.ts`                                                                 |
| `dev`       | `yarn build && PORT=3100 API_INTERNAL_URL=${API_INTERNAL_URL:-http://localhost:3001} node dist/server/server.mjs` |
| `typecheck` | `tsc --noEmit`                                                                                                    |
| `test`      | `vp test run`                                                                                                     |

Dependencies: `hono` `4.13.23`, `@hono/node-server` `2.1.11`, `react` and `react-dom` `^19.3.1`. Dev dependencies: `@types/node` `^24`, `@types/react`, `@types/react-dom`, `typescript`, `vite`, `vite-plus`, with the same versions as `apps/app`.

`tsconfig.json`: the compiler options of `apps/app/tsconfig.json`, plus `"types": ["node"]`, with no `references`.

`vite.config.ts`:

```ts
import { defineConfig } from "vite-plus";

// `vp build` makes the CSS. `vp build --ssr` makes one server file with all dependencies.
export default defineConfig(({ isSsrBuild }) => ({
  base: "/to/_assets/",
  publicDir: false,
  build: isSsrBuild
    ? { outDir: "dist/server", rollupOptions: { output: { entryFileNames: "server.mjs" } } }
    : {
        outDir: "dist/client",
        assetsDir: "",
        // Not the default `.vite/` folder: the CI artifact upload drops hidden files.
        manifest: "manifest.json",
        rollupOptions: { input: "src/styles.css" },
      },
  ssr: { noExternal: true },
  define: isSsrBuild ? { "process.env.NODE_ENV": JSON.stringify("production") } : {},
}));
```

Run: `yarn install`
Expected: PASS. `yarn.lock` gets the `@dearest/sites` entry and the new packages.

- [ ] **Step 2: Write the failing tests in `siteSource.test.ts`**

Use a fake `fetch` and a fake `now`.

| Test                                        | Assert                                                                                                         |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `maps_the_api_body`                         | The URL is `http://api:3001/internal/sites/alex-and-sam`. The result has `publishedAt` and `securityLevel`.    |
| `keeps_a_result_for_30_seconds`             | At 29 999 ms, one fetch. At 30 000 ms, two fetches.                                                            |
| `keeps_a_missing_result_for_30_seconds`     | A `404` gives `missing`. The same times as above.                                                              |
| `shares_one_fetch_between_concurrent_calls` | Two calls, one fetch, two equal results.                                                                       |
| `serves_the_old_copy_when_the_api_fails`    | For a thrown error, status `500`, bad JSON and a body with no `name`: the result is `found` with the old name. |
| `drops_the_old_copy_after_one_hour`         | At 3 600 000 ms, `unavailable`.                                                                                |
| `waits_5_seconds_before_the_next_try`       | After a failed fetch, a call 4 999 ms later does not fetch.                                                    |
| `replaces_a_copy_with_missing_on_404`       | `found`, then `404` after the TTL, gives `missing`.                                                            |
| `does_not_keep_unavailable`                 | With no copy, two calls give two fetches.                                                                      |
| `limits_the_number_of_entries`              | After 1 001 slugs, a call for the first slug fetches again.                                                    |
| `stops_a_slow_fetch`                        | The fetch gets an `AbortSignal`. An abort gives `unavailable`.                                                 |
| `does_not_log_the_body`                     | A bad body with `"password": "secret"` does not put `secret` in the log.                                       |

- [ ] **Step 3: Run the tests to make sure they fail**

Run: `yarn workspace @dearest/sites test`
Expected: FAIL. The module `./siteSource` does not exist.

- [ ] **Step 4: Implement `createSiteSource`**

Use a `Map` for the entries, because it keeps the insert order. Use `AbortSignal.timeout(TIMEOUT_MS)`.

- [ ] **Step 5: Run the tests to make sure they pass**

Run: `yarn workspace @dearest/sites test`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
yarn fmt && git add apps/sites yarn.lock && git commit -m "feat(sites): read and cache published sites"
```

---

### Task 4: `apps/sites`: pages, routes and server (web)

**Files:**

- Create: `apps/sites/src/pages.tsx`, `apps/sites/src/assets.ts`, `apps/sites/src/app.tsx`, `apps/sites/src/app.test.ts`, `apps/sites/src/server.ts`, `apps/sites/src/styles.css`

**Interfaces:**

- Consumes: `SiteSource` from Task 3.
- Produces:
  - `pages.tsx`: `SitePage({ name, cssHref })`, `MessagePage({ title, message, cssHref })`, and `renderPage(element: ReactElement): Promise<string>`. Slice 2 moves `SitePage` to `packages/blocks`.
  - `assets.ts`: `type Assets = { cssHref: string; files: Map<string, { body: Uint8Array<ArrayBuffer>; contentType: string }> }` and `loadAssets(clientDir: string): Assets`. It reads `manifest.json`, loads each listed file into memory, and throws if the CSS entry is missing.
  - `app.tsx`: `createApp(deps: { getSite: SiteSource; assets: Assets; version: string }): Hono`.

The routes:

| Request                                             | Response                                            |
| --------------------------------------------------- | --------------------------------------------------- |
| `GET /to/_health`                                   | `200`, text `ok`                                    |
| `GET /to/_assets/<file>` in `assets.files`          | `200`, the immutable cache header                   |
| `GET /to/<slug>` or `/to/<slug>/`, found and `open` | `200` HTML, `Cache-Control: no-cache`, `ETag`       |
| The same, with a matching `If-None-Match`           | `304`, no body, the same two headers                |
| `<slug>` with a capital letter, valid in lower case | `301` to `/to/<lower case slug>`                    |
| Invalid slug                                        | `404`. Do not call `getSite`.                       |
| `missing`, or a security level that is not `open`   | `404`, `Cache-Control: no-cache`                    |
| `unavailable`                                       | `503`, `Cache-Control: no-store`, `Retry-After: 30` |
| Each other path or method                           | `404`                                               |

The valid slug pattern is `^[a-z0-9]+(-[a-z0-9]+)*$` with 3 to 63 characters.

The ETag is `W/"<SHA-256, base64url>"` of `version`, `assets.cssHref`, `publishedAt` and `name`, with a separator between them.

Each response has these headers, the same as `apps/app/nginx.conf`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.

Each page has `lang="en"`, `charset="utf-8"`, the viewport meta tag, a `<title>` and the CSS link. `SitePage` shows the name in an `h1` inside `main`, and the title is the name. The message pages use this text:

| Status | Title                        | Message                               |
| ------ | ---------------------------- | ------------------------------------- |
| 404    | Page not found               | Check the address in your invitation. |
| 503    | We cannot show this page now | Wait a minute and try again.          |

`styles.css` centres the content, uses a system font, and sets `overflow-wrap: anywhere` on the `h1`, so a long name fits a phone.

- [ ] **Step 1: Write the failing tests in `app.test.ts`**

Use `app.request()` from Hono, a fake `getSite` and a fake `Assets`.

| Test                                | Assert                                                                                                                                 |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `shows_the_names`                   | `200`, HTML starts with `<!DOCTYPE html>`, has `<h1>Alex &amp; Sam</h1>`.                                                              |
| `escapes_the_name`                  | The name `<script>alert(1)</script>` gives no `<script` in the body.                                                                   |
| `ships_no_javascript`               | The body has no `<script`.                                                                                                             |
| `accepts_a_final_slash`             | `/to/alex-and-sam/` gives `200`.                                                                                                       |
| `redirects_capital_letters`         | `/to/Alex-And-Sam` gives `301` with `Location: /to/alex-and-sam`.                                                                      |
| `rejects_bad_slugs_without_a_fetch` | `/to/a_b`, `/to/ab`, `/to/a%2F..%2Fb` give `404`. `getSite` has 0 calls.                                                               |
| `missing_site_gives_404`            | The text and the header from the tables.                                                                                               |
| `locked_site_gives_404`             | For `password` and `pin`: `404`, and the body does not have the name or the password.                                                  |
| `unavailable_gives_503`             | The status, the two headers and the text.                                                                                              |
| `matching_etag_gives_304`           | A second request with the ETag. Also with a list: `W/"x", <etag>`.                                                                     |
| `etag_changes_with_the_build`       | Change only `version`, only `cssHref`, only `publishedAt`, only `name`. Each time the ETag is different, and the old ETag gives `200`. |
| `serves_a_hashed_asset`             | The content type `text/css; charset=utf-8` and the immutable header.                                                                   |
| `unknown_asset_gives_404`           | `/to/_assets/manifest.json` and `/to/_assets/..%2Fserver.mjs` give `404`.                                                              |
| `health_is_ok`                      | `200`, `ok`.                                                                                                                           |
| `subpage_gives_404`                 | `/to/alex-and-sam/travel`, `/`, `/to/` and a `POST` give `404`.                                                                        |
| `has_security_headers`              | The four headers, on a `200` and on a `404`.                                                                                           |

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `yarn workspace @dearest/sites test`
Expected: FAIL. The module `./app` does not exist.

- [ ] **Step 3: Implement `pages.tsx`, `assets.ts`, `app.tsx` and `styles.css`**

`renderPage` uses `renderToReadableStream` and reads the stream as text. Use `new Hono({ strict: false })`. `loadAssets` does not put `manifest.json` in `files`.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `yarn workspace @dearest/sites test`
Expected: PASS.

- [ ] **Step 5: Write `server.ts`**

It reads `API_INTERNAL_URL` (required; exit with a message that names it) and `PORT` (default `3000`). It loads the assets from `../client` relative to `import.meta.url`. `version` is the SHA-256 of its own file. It serves with `serve` from `@hono/node-server`. On `SIGTERM` and `SIGINT`, it closes the server and exits.

- [ ] **Step 6: Build and check against the local API**

Start the API (`docker compose up --build -d` in the API repository). Then run: `yarn typecheck && yarn workspace @dearest/sites dev`.

In a second shell, run `curl -i localhost:3100/to/_health` and `curl -i localhost:3100/to/none-here`.
Expected: `200 ok`, then `404` with "Page not found".

Run `curl -s localhost:3100/to/none-here`, take the `href` of the CSS link, and request it.
Expected: `200` with `max-age=31536000, immutable`.

- [ ] **Step 7: Commit**

```bash
yarn fmt && git add apps/sites && git commit -m "feat(sites): serve the guest page with the names of the couple"
```

---

### Task 5: The `sites` image and CI (web)

**Files:**

- Create: `apps/sites/Dockerfile`, `apps/sites/.dockerignore`, `.github/scripts/changed-images.sh`, `.github/scripts/changed-images.test.sh`
- Modify: `.github/workflows/ci.yml`, `.github/dependabot.yml`, `README.md`

**Interfaces:**

- Consumes: `apps/sites/dist/` from Task 4.
- Produces: `changed-images.sh` reads file paths on stdin, one on each line. It prints two lines, `web=true|false` and `sites=true|false`.

| Path                                                                                                | Images        |
| --------------------------------------------------------------------------------------------------- | ------------- |
| `apps/app/**`                                                                                       | web           |
| `apps/sites/**`                                                                                     | sites         |
| `packages/**`, `.github/**`, `package.json`, `yarn.lock`, `.yarnrc.yml`, `.nvmrc`, `vite.config.ts` | web and sites |
| Each other path                                                                                     | none          |

- [ ] **Step 1: Write the failing test `changed-images.test.sh`**

It is a POSIX shell script that stops with a non-zero status at the first wrong output. Test these inputs: empty (both false); `README.md` and `docs/a.md` (both false); `apps/app/src/main.tsx` (web only); `apps/sites/src/app.tsx` (sites only); `packages/blocks/x.ts`, `yarn.lock` and `.github/workflows/ci.yml` (each gives both); `apps/app/a` with `apps/sites/b` (both).

- [ ] **Step 2: Run it to make sure it fails**

Run: `sh .github/scripts/changed-images.test.sh`
Expected: FAIL. The script does not exist.

- [ ] **Step 3: Write `changed-images.sh`, then run the test again**

Expected: PASS.

- [ ] **Step 4: Write the image files**

`.dockerignore` has `*` and `!dist`.

```dockerfile
# The CI job builds the server and puts the files in dist/.
# This image only runs those files. It does not install packages.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/server/server.mjs"]
```

- [ ] **Step 5: Run the image**

```bash
yarn workspace @dearest/sites build && docker build -t dearest-sites apps/sites
```

```bash
docker run --rm -d --name dearest-sites -p 3101:3000 -e API_INTERNAL_URL=http://host.docker.internal:3001 dearest-sites
```

Expected: `curl -i localhost:3101/to/_health` gives `200 ok`. `time docker stop dearest-sites` ends in less than 5 seconds.

- [ ] **Step 6: Change `ci.yml`**

- Workflow `concurrency`: set `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`. A cancelled `main` run can lose a deploy.
- `check` job: add a step that runs `sh .github/scripts/changed-images.test.sh`. Add a second artifact upload, name `sites-dist`, path `apps/sites/dist`.
- `deploy` job: add the permission `actions: read`. Check out with `fetch-depth: 0`.
- Add a step with the ID `changed`. It gets the commit of the last successful run:
  `gh run list --workflow ci.yml --branch main --event push --status success --limit 1 --json headSha --jq '.[0].headSha // empty'`.
  Set `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}` on this step.
  It sends `git diff --name-only "$base" "$GITHUB_SHA"` to the script, and writes the output to `$GITHUB_OUTPUT`. If `base` is empty or `git diff` fails, it writes `web=true` and `sites=true`.
- Put `if: steps.changed.outputs.web == 'true'` on the web download, build and webhook steps. Add the same three steps for `sites` with `if: steps.changed.outputs.sites == 'true'`.
- The `sites` build uses `context: apps/sites`, the tags `${{ env.IMAGE }}/sites:latest` and `:${{ github.sha }}`, and the webhook secret `DOKPLOY_SITES_WEBHOOK_URL`.
- Give each of the two image builds its own cache `scope` (`web`, `sites`).
- Pin each new action by commit hash, as the file does now.

- [ ] **Step 7: Update Dependabot and the README**

Add a `docker` entry for `/apps/sites` in `dependabot.yml`.

In `README.md`: add `apps/sites/` to "Repository layout", with its run command (`yarn workspace @dearest/sites dev`, port 3100, needs the API internal port). Add `API_INTERNAL_URL` and `PORT` to the environment table. Say in "CI" that `main` builds only the changed images, and name the two webhook secrets.

- [ ] **Step 8: Run all checks and commit**

Run: `yarn fmt && yarn fmt:check && yarn typecheck && yarn test && yarn build`
Expected: PASS.

```bash
git add apps/sites .github README.md && git commit -m "ci: build and deploy the sites image"
```

---

### Task 6: The builder: site API and slug rules (web)

**Files:**

- Create: `apps/app/src/api/sites.ts`, `apps/app/src/api/sites.test.ts`
- Modify: `apps/app/src/api/index.ts`, `apps/app/src/api/errors.ts`, `apps/app/src/api/errors.test.ts`, `apps/app/src/slug.ts`, `apps/app/src/slug.test.ts`, `apps/app/src/vite-env.d.ts`, `apps/app/.env.development`, `apps/app/.env.production`

**Interfaces:**

- Consumes: `getSite` and `updateSiteSettings` from the generated client. Make the client from the local API first: `OPENAPI_URL=http://localhost:3000/openapi.json yarn api:generate`.
- Produces:
  - `siteKeys.detail(tenantId)` is `["tenants", tenantId, "site"]`.
  - `fetchSite(tenantId: string): Promise<Site | null>`, `saveSiteSettings(tenantId: string, input: { slug: string }): Promise<Site>`.
  - `useSite(tenantId)` and `useSaveSiteSettings(tenantId)`. A successful save writes the result to the query cache.
  - In `slug.ts`: `weddingSlug(name)` now gives 63 characters at most, with no final `-`. New: `slugError(slug: string): string | null`, `headerSlug(site: { slug: string } | null | undefined, weddingName: string): string` and `siteUrl(slug: string): string`.
  - `VITE_SITES_BASE_URL`: `http://localhost:3100/to` in development, `https://dearest.rsvp/to` in production.

- [ ] **Step 1: Write the failing tests**

In `sites.test.ts`, use the `mockFetch` pattern of `invites.test.ts`:

- `fetch_site_gives_null_before_the_first_save`: the body `{ site: null }` gives `null`.
- `fetch_site_gives_the_site`: the URL is `http://api.test/tenants/t1/site`.
- `save_sends_the_slug`: `PUT http://api.test/tenants/t1/site/settings`, body `{"slug":"alex-and-sam"}`.

In `slug.test.ts`:

- `weddingSlug_cuts_a_long_name`: `weddingSlug("a".repeat(62) + " bc")` is `"a".repeat(62)`.
- `slugError_accepts_valid_slugs`: `"abc"`, `"alex-and-sam"` give `null`.
- `slugError_names_the_rule`: `"ab"` and `"a".repeat(64)` give `"Use 3 to 63 characters."`. `"a_b"`, `"-abc"`, `"a--b"`, `"Alex"` give `"Use letters a to z, numbers and single hyphens."`.
- `headerSlug_uses_the_saved_slug`: a site gives its slug. `null` gives `weddingSlug(name)`. `undefined` gives `""`.
- `siteUrl_joins_the_base_and_the_slug`: with `VITE_SITES_BASE_URL` set to `https://dearest.rsvp/to`, the result is `https://dearest.rsvp/to/alex-and-sam`.

In `errors.test.ts`: `slug_taken` gives `"Another wedding uses this address. Choose a different one."`.

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `yarn workspace @dearest/app test`
Expected: FAIL. The module `./sites` does not exist.

- [ ] **Step 3: Implement the module, the slug functions and the error code**

Add `slug_taken` to `ERROR_CODES` and `MESSAGES`. Export `./sites` and the types `Site` and `SiteState` from `api/index.ts`. Replace the old comment in `slug.ts` that says the API does not store a slug.

- [ ] **Step 4: Run the checks**

Run: `yarn test && yarn typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
yarn fmt && git add apps/app && git commit -m "feat(app): add the site settings API and the slug rules"
```

---

### Task 7: The builder: the Website page (web)

**Files:**

- Create: `apps/app/src/pages/WebsitePage.tsx`
- Modify: `apps/app/src/router.tsx`, `apps/app/src/components/WeddingLayout.tsx`, `apps/app/src/components/WeddingGuide.tsx`, `apps/app/src/pages/WeddingHomePage.tsx`, `apps/app/src/onboarding/guideContent.ts`, `apps/app/src/onboarding/guideContent.test.ts`, `README.md`

**Interfaces:**

- Consumes: all names that Task 6 produces.
- Produces: the route `/w/$tenantId/website`. `isStepReady(id: GuideStepId): boolean` in `guideContent.ts`. `WeddingGuide({ tenantId }: { tenantId: string })`.

- [ ] **Step 1: Write the failing test**

`guide_only_the_website_step_is_ready`: `isStepReady("website")` is `true`. It is `false` for each other step.

Run: `yarn workspace @dearest/app test`
Expected: FAIL. `isStepReady` does not exist.

- [ ] **Step 2: Implement `isStepReady`, and run the test again**

Expected: PASS.

- [ ] **Step 3: Write `WebsitePage` and the route**

Follow `MembersPage.tsx` for the load state and `AppAlert`. The page shows:

- The title "Website".
- A loader until `useSite` and `useTenant` have data. A load error shows an alert with the title "Could not load the website". Do not show the form after an error.
- A text field "Website address" with the fixed prefix `dearest.rsvp/to/`. Its first value is the saved slug, or `weddingSlug(name)`. On submit, trim the value and make it lower case, then check it with `slugError`.
- If a site exists, the warning "Links you already sent will stop working."
- A button: "Create website" with no site, "Save address" with a site. A save error shows an alert with the title "Could not save the address".
- If a site exists, a link to `siteUrl(site.slug)` that opens in a new tab, and the text "Changes can take up to 30 seconds to show."

- [ ] **Step 4: Connect the navigation, the header and the guide**

- `WeddingLayout`: a ready step is a `NavItemLink` to `/w/$tenantId/website` with no "Soon" badge. The header shows `headerSlug(useSite(tenantId).data, current.tenant_name)`.
- `WeddingGuide`: the card of a ready step is a link to the Website page and has no "Coming soon" badge. `WeddingHomePage` passes `tenantId`.
- `README.md`: add `/w/$tenantId/website` to "Pages" and `VITE_SITES_BASE_URL` to the environment table.

- [ ] **Step 5: Check the full flow in a browser**

Start the API, `yarn workspace @dearest/sites dev` and `yarn dev`. Do these checks:

1. The home page card "Build your website" opens the Website page.
2. The field has the slug from the wedding name. The header shows the same text.
3. Click "Create website". The link opens a page that shows the wedding name.
4. Change the slug. The header changes. After 30 seconds or less, the old address shows "Page not found" and the new address shows the name.
5. Use the slug of a second wedding. The page shows the "taken" message.
6. Type `Alex_Sam`. The field shows the rule, and the app sends no request.
7. Open the guest page at a width of 375 px. A long name fits. The network panel shows no JavaScript.
8. Stop the API. Reload the guest page. It shows the last copy.

- [ ] **Step 6: Run all checks, commit, push and open the web pull request**

Run: `yarn fmt && yarn fmt:check && yarn typecheck && yarn test && yarn build`
Expected: PASS.

```bash
git add apps/app README.md && git commit -m "feat(app): add the Website page"
```

The `check` job reads the spec from the deployed API. It fails until the API pull request is merged and deployed.

---

## Rollout

The owner does these steps, because they change production.

1. In Dokploy, make sure that the API app has no domain and no published port for `3001`.
2. Merge the API pull request. After the deploy, run `curl -i https://api.dearest.rsvp/internal/sites/none`. Expected: `404` with an empty body.
3. Check what `dearest.rsvp` serves today, because a DNS change moves it. Run `dig +short dearest.rsvp` and `curl -sI https://dearest.rsvp/`. If a different server serves a page that you must keep, move that page first.
4. Make sure that the DNS of `dearest.rsvp` points to the VPS.
5. In Dokploy, make an application for `sites`. Do not deploy it yet: the image exists only after the web merge. The merge builds the image and calls the webhook.
   - Image: `ghcr.io/<owner>/dearest.rsvp-web/sites:latest`, with the same registry access as the web app.
   - Environment: `API_INTERNAL_URL=http://<API app name in Dokploy>:3001`.
   - Domain: host `dearest.rsvp`, path `/to/`, container port `3000`, HTTPS on, "strip path" off.
   - Update order: "start-first". The new container then becomes healthy before the old container stops.
6. Add the deploy webhook of that application as the GitHub secret `DOKPLOY_SITES_WEBHOOK_URL`. Do this before the merge. Then merge the web pull request.
7. Do these checks:
   - Set a slug in `app.dearest.rsvp`. Open `https://dearest.rsvp/to/<slug>` on a phone. It shows the names.
   - `curl -i https://dearest.rsvp/to/_health` gives `200 ok`.
   - `curl -i https://dearest.rsvp/to` (no final slash) gives a sensible page from the marketing router.
   - `curl -i https://dearest.rsvp/tos` does not come from `sites` (no "Page not found. Check the address in your invitation.").
   - `curl --max-time 5 http://<VPS IP>:3001/internal/sites/<slug>` does not connect.
   - A Lighthouse mobile run shows an LCP of 2.0 s or less, a CLS of 0.05 or less, and 0 KB of JavaScript.

### Roll back the API

The database stores the name of each migration that ran. After the API deploys, the new API runs `m20261127_000001_create_sites_table` at its first start. The previous API image does not have the file of that migration. If you deploy it again, it stops at the start (`Migrator::up`) with the error `Migration file of version 'm20261127_000001_create_sites_table' is missing`. The whole API is then down.

Prefer to roll forward: correct the fault, and deploy a new image.

Warning: `down` removes the `sites` table. You lose all slugs and site documents, and the links that guests have stop. `sites` can show its last copy of a page for 1 hour at most.

Warning: `migration down -n 1` removes the last migration that ran. If `m20261127_000001_create_sites_table` did not run, the last migration is `m20261114_000001_create_auth_tables`. Its `down` drops `invites`, `email_tokens`, `sessions`, `user_tenant_memberships`, `tenants` and `users`. This occurs if the new container failed before it ran the migration. Always do step 3 before step 4.

To go back to the previous API image:

1. Keep the new image. The old image cannot run `down` or `status`, because it does not have the migration file.
2. In Dokploy, stop the new API service. If the service stays active, an automatic restart runs the migration again after `down`.
3. Check the migrations in a temporary container of the new image. The container must reach the database. In a default Dokploy setup, the network is `dokploy-network`. Check the name on the server. Get `DATABASE_URL` from the environment of the API application.

   ```bash
   docker run --rm --network <database network> -e DATABASE_URL='<connection string>' \
     ghcr.io/<owner>/dearest.rsvp-api:<new commit SHA> migration status
   ```

   The output shows the status of each migration. This is the output when the `sites` migration ran:

   ```text
   Migration 'm20261114_000001_create_auth_tables'... Applied
   Migration 'm20261127_000001_create_sites_table'... Applied
   ```

4. Read the status of `m20261127_000001_create_sites_table`.
   - If the status is `Applied`, run the same command with `migration down -n 1` in place of `migration status`. The output must say `Rolling back migration 'm20261127_000001_create_sites_table'`. If it names a different migration, stop and ask for help.
   - If the status is `Pending`, do not run `down`. The `sites` table does not exist. Go to step 5.
5. Deploy the old image: in Dokploy, set the image tag to the old commit SHA. Start the service.
6. Revert the change on API `main`. If you do not, the next deploy applies the migration again.
7. After the revert deploys, set the image tag in Dokploy to `latest` again. Do not leave the old commit SHA as the tag.

`-n 1` removes only the last migration that ran. If a later release adds more migrations, count them and change the number.

Do not only delete the row in `seaql_migrations`. The table stays, so the next deploy of the new code fails when it tries to create the table (`relation "sites" already exists`).
