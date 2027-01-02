import { randomUUID } from "node:crypto";
import {
  answerField,
  attendField,
  nameField,
  shownNameField,
  type PartyRsvp,
} from "@dearest/blocks";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createApp } from "./app";
import type { Assets } from "./assets";
import type { GuestApi } from "./guestApi";
import type { PublishedSite, SiteSource } from "./siteSource";

const PARTY = "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e1f";
const OTHER = "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e20";
const PASSWORD = "sunflower";

const page = (id: string, kind: string, slug: string, heading: string) => ({
  id,
  kind,
  slug,
  title: id,
  blocks: [
    {
      id: `${id}-block`,
      type: "text",
      content: {
        body: {
          type: "doc",
          content: [
            { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: heading }] },
          ],
        },
      },
    },
  ],
});

const PAGES = [
  page("gate", "gate", "_gate", "Welcome, friends"),
  page("home", "home", "", "Home block"),
  page("travel", "page", "travel", "Travel block"),
  page("reply", "rsvp", "rsvp", "Please reply"),
];

const site: PublishedSite = {
  name: "Alex & Sam",
  publishedAt: "2026-11-27T10:00:00Z",
  securityLevel: "open",
  password: null,
  weddingDate: null,
  document: { schemaVersion: 1, pages: PAGES },
};

const rsvp: PartyRsvp = {
  partyId: PARTY,
  names: ["John Smith", "Priya Patel"],
  events: [],
};

const assets: Assets = { cssHref: "/to/_assets/styles-abc123.css", files: new Map() };

const guests = {
  partyByToken: vi.fn<GuestApi["partyByToken"]>(),
  partiesByName: vi.fn<GuestApi["partiesByName"]>(),
  readRsvp: vi.fn<GuestApi["readRsvp"]>(),
  saveRsvp: vi.fn<GuestApi["saveRsvp"]>(),
};

beforeEach(() => {
  vi.resetAllMocks();
  guests.partyByToken.mockResolvedValue({
    kind: "ok",
    value: { id: PARTY, names: rsvp.names },
  });
  guests.partiesByName.mockResolvedValue({ kind: "ok", value: [] });
  guests.readRsvp.mockResolvedValue({ kind: "ok", value: rsvp });
});

function appWith(changes: Partial<PublishedSite> = {}) {
  const getSite: SiteSource = async () => ({ kind: "found", site: { ...site, ...changes } });
  return createApp({ getSite, guests, assets, version: "build-1" });
}

const app = appWith();
const locked = appWith({ securityLevel: "password", password: PASSWORD });
const noRsvp = { document: { schemaVersion: 1 as const, pages: PAGES.slice(0, 3) } };

const LINK = { Cookie: "dearest_party=link.abc123" };
const NAME = { Cookie: `dearest_party=name.${PARTY}` };
const GATE = { Cookie: `dearest_gate=${PASSWORD}` };
const FIND_TEXT = "Find my invitation";
// React puts a comment between two texts.
const FORM_TEXT = "Reply for <!-- -->John Smith and Priya Patel";

const post = (
  target: typeof app,
  path: string,
  fields: Record<string, string> = {},
  headers: Record<string, string> = {},
) =>
  target.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers },
    body: new URLSearchParams(fields).toString(),
  });

function expectPrivate(response: Response) {
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
  expect(response.headers.get("ETag")).toBeNull();
}

function expectUnavailable(response: Response) {
  expect(response.status).toBe(503);
  expectPrivate(response);
  expect(response.headers.get("Retry-After")).toBe("30");
}

function expectNoApiCall() {
  for (const call of Object.values(guests)) expect(call).not.toHaveBeenCalled();
}

const removes = /^dearest_party=;.*Max-Age=0/;

describe("an invite link", () => {
  it("the_capital_letter_redirect_keeps_the_invite", async () => {
    const response = await app.request("/to/Alex-And-Sam?invite=abc123");

    expect(response.status).toBe(301);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam?invite=abc123");
    // A browser must not keep an address with a token.
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("the_address_has_no_token_after_the_redirect", async () => {
    const response = await app.request("/to/alex-and-sam?invite=abc123");

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/rsvp");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Set-Cookie")).toMatch(
      /^dearest_party=link\.abc123;.*HttpOnly; Secure; SameSite=Lax/,
    );
    expect(response.headers.get("Set-Cookie")).toContain("Max-Age=7776000; Path=/to/alex-and-sam;");
    expect(guests.partyByToken.mock.calls).toEqual([["alex-and-sam", "abc123"]]);
  });

  it("opens_a_site_with_a_password_and_does_not_ask_for_it", async () => {
    const response = await locked.request("/to/alex-and-sam?invite=abc123");

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/rsvp");
  });

  it("stays_on_a_page_that_is_not_home", async () => {
    const response = await app.request("/to/alex-and-sam/travel?invite=abc123");

    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/travel");
  });

  it("goes_to_home_without_an_rsvp_page", async () => {
    const response = await appWith(noRsvp).request("/to/alex-and-sam?invite=abc123");

    expect(response.headers.get("Location")).toBe("/to/alex-and-sam");
  });

  it.each(["abc123", "..", "a%20b", ""])(
    "that_matches_nothing_sets_no_cookie: %s",
    async (token) => {
      guests.partyByToken.mockResolvedValue({ kind: "missing" });

      const response = await locked.request(`/to/alex-and-sam?invite=${token}`);

      expect(response.status).toBe(303);
      expect(response.headers.get("Location")).toBe("/to/alex-and-sam");
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(response.headers.get("Set-Cookie")).toBeNull();
      // A text that cannot be a token does not go to the API.
      expect(guests.partyByToken).toHaveBeenCalledTimes(token === "abc123" ? 1 : 0);
    },
  );

  it("a_link_shows_the_503_page_if_the_api_fails", async () => {
    guests.partyByToken.mockResolvedValue({ kind: "unavailable" });

    expect((await locked.request("/to/alex-and-sam?invite=abc123")).status).toBe(503);
  });
});

describe("the access to a site with a password", () => {
  it("a_link_cookie_opens_the_site", async () => {
    const response = await locked.request("/to/alex-and-sam/travel", { headers: LINK });

    expectPrivate(response);
    expect(await response.text()).toContain("Travel block");
  });

  it.each(["/to/alex-and-sam/travel", "/to/alex-and-sam/unknown"])(
    "a_link_cookie_that_matches_nothing_gets_the_gate_page %s",
    async (path) => {
      guests.partyByToken.mockResolvedValue({ kind: "missing" });

      const response = await locked.request(path, { headers: LINK });

      expect(response.status).toBe(200);
      expect(await response.text()).toContain("Welcome, friends");
    },
  );

  it("a_link_cookie_gets_the_503_page_if_the_api_fails", async () => {
    guests.partyByToken.mockResolvedValue({ kind: "unavailable" });

    const response = await locked.request("/to/alex-and-sam/travel", { headers: LINK });

    expect(response.status).toBe(503);
  });

  // A different answer tells a visitor without access which address is a real page.
  it("each_address_gets_the_same_503_if_the_api_fails", async () => {
    guests.partyByToken.mockResolvedValue({ kind: "unavailable" });

    const answers = await Promise.all(
      ["rsvp", "travel", "unknown"].map(async (pageSlug) => {
        const response = await locked.request(`/to/alex-and-sam/${pageSlug}`, { headers: LINK });
        return {
          status: response.status,
          headers: [...response.headers],
          body: await response.text(),
        };
      }),
    );

    expect(answers[0]!.status).toBe(503);
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
  });

  it("a_name_cookie_does_not_open_a_site_with_a_password", async () => {
    const response = await locked.request("/to/alex-and-sam/rsvp", { headers: NAME });

    expect(await response.text()).toContain("Welcome, friends");
    expectNoApiCall();
  });

  it("a_good_gate_cookie_and_an_open_site_need_no_token_check", async () => {
    await locked.request("/to/alex-and-sam/travel", {
      headers: { Cookie: `${GATE.Cookie}; ${LINK.Cookie}` },
    });
    await app.request("/to/alex-and-sam/travel", { headers: LINK });

    expectNoApiCall();
  });
});

describe("the RSVP page", () => {
  it("has_no_etag_and_is_private", async () => {
    const response = await app.request("/to/alex-and-sam/rsvp", {
      headers: { "If-None-Match": "*" },
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expectPrivate(response);
    expect(html).toContain("Please reply");
    expect(html).toContain(FIND_TEXT);
    expect(html).toContain('action="/to/alex-and-sam/_find"');
    expect(html).not.toContain("<script");
    expectNoApiCall();
  });

  it("is_the_only_page_with_the_form", async () => {
    const response = await app.request("/to/alex-and-sam/travel");

    expect(response.headers.get("ETag")).not.toBeNull();
    expect(await response.text()).not.toContain(FIND_TEXT);
  });

  it.each([
    ["name", NAME],
    ["link", LINK],
  ])("shows_the_form_of_the_party_of_a_cookie: %s", async (_way, headers) => {
    const response = await app.request("/to/alex-and-sam/rsvp", { headers });
    const html = await response.text();

    expectPrivate(response);
    expect(html).toContain(FORM_TEXT);
    expect(html).toContain('action="/to/alex-and-sam/_forget"');
    expect(guests.readRsvp.mock.calls).toEqual([["alex-and-sam", PARTY]]);
  });

  it.each([
    ["the party", NAME, () => guests.readRsvp.mockResolvedValue({ kind: "missing" })],
    ["the link", LINK, () => guests.partyByToken.mockResolvedValue({ kind: "missing" })],
  ])("removes_the_cookie_if_it_cannot_find %s", async (_what, headers, arrange) => {
    arrange();

    const response = await app.request("/to/alex-and-sam/rsvp", { headers });

    expect(response.headers.get("Set-Cookie")).toMatch(removes);
    expect(await response.text()).toContain(FIND_TEXT);
  });

  it.each([
    ["readRsvp", NAME, () => guests.readRsvp.mockResolvedValue({ kind: "unavailable" })],
    ["partyByToken", LINK, () => guests.partyByToken.mockResolvedValue({ kind: "unavailable" })],
  ])("shows_the_503_page_if %s fails", async (_what, headers, arrange) => {
    arrange();

    const response = await app.request("/to/alex-and-sam/rsvp", { headers });

    expectUnavailable(response);
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it("is_private_if_the_access_check_fails", async () => {
    guests.partyByToken.mockResolvedValue({ kind: "unavailable" });

    expectUnavailable(await locked.request("/to/alex-and-sam/rsvp", { headers: LINK }));
  });
});

describe("the name search", () => {
  const search = (name = "John Smith") => post(app, "/to/alex-and-sam/_find", { name });

  it("shows_that_no_name_matches", async () => {
    const response = await search("Jon Smith");
    const html = await response.text();

    expect(response.status).toBe(200);
    expectPrivate(response);
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect(html).toContain("We cannot find that name.");
    expect(html).toContain('value="Jon Smith"');
    expect(guests.partiesByName.mock.calls).toEqual([["alex-and-sam", "Jon Smith"]]);
  });

  it("sets_the_cookie_for_one_match", async () => {
    guests.partiesByName.mockResolvedValue({
      kind: "ok",
      value: [{ id: PARTY, names: rsvp.names }],
    });

    const response = await search();

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/rsvp");
    expectPrivate(response);
    expect(response.headers.get("Set-Cookie")).toMatch(
      new RegExp(`^dearest_party=name\\.${PARTY};.*HttpOnly; Secure; SameSite=Lax`),
    );
  });

  it("asks_which_party_for_more_matches", async () => {
    guests.partiesByName.mockResolvedValue({
      kind: "ok",
      value: [
        { id: PARTY, names: rsvp.names },
        { id: OTHER, names: ["John Smith"] },
      ],
    });

    const response = await search();
    const html = await response.text();

    expectPrivate(response);
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect(html).toContain('action="/to/alex-and-sam/_pick"');
    expect(html).toContain(`value="${PARTY}"`);
    expect(html).toContain(`value="${OTHER}"`);
  });

  it("shows_the_503_page_if_the_api_fails", async () => {
    guests.partiesByName.mockResolvedValue({ kind: "unavailable" });

    expectUnavailable(await search());
  });
});

describe("the choice of a party", () => {
  const pick = (party: string) => post(app, "/to/alex-and-sam/_pick", { party });

  it("sets_the_cookie_for_a_party_of_the_site", async () => {
    const response = await pick(PARTY);

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/rsvp");
    expectPrivate(response);
    expect(response.headers.get("Set-Cookie")).toMatch(
      new RegExp(`^dearest_party=name\\.${PARTY};`),
    );
    expect(guests.readRsvp.mock.calls).toEqual([["alex-and-sam", PARTY]]);
  });

  it("shows_the_search_for_an_unknown_party", async () => {
    guests.readRsvp.mockResolvedValue({ kind: "missing" });

    const response = await pick(OTHER);

    expect(response.headers.get("Set-Cookie")).toBeNull();
    expectPrivate(response);
    expect(await response.text()).toContain(FIND_TEXT);
  });

  it("shows_the_503_page_if_the_api_fails", async () => {
    guests.readRsvp.mockResolvedValue({ kind: "unavailable" });

    const response = await pick(PARTY);

    expectUnavailable(response);
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it.each(["", "..", "../x"])("does_not_send_a_bad_party_to_the_api: %s", async (party) => {
    const response = await pick(party);

    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect(await response.text()).toContain(FIND_TEXT);
    expectNoApiCall();
  });
});

describe("Not you", () => {
  it("removes_the_cookie", async () => {
    const response = await post(app, "/to/alex-and-sam/_forget", {}, NAME);

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/rsvp");
    expectPrivate(response);
    expect(response.headers.get("Set-Cookie")).toMatch(removes);
    expect(response.headers.get("Set-Cookie")).toContain("Path=/to/alex-and-sam");
  });
});

describe("the reply", () => {
  const JOHN = "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e31";
  const PLUS_ONE = "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e32";
  const EVENT = "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e41";
  const john = { guestId: JOHN, name: "John Smith", plusOneOf: null, attending: null, answers: {} };
  const guest = {
    guestId: PLUS_ONE,
    name: null,
    plusOneOf: "John Smith",
    attending: null,
    answers: {},
  };
  const ceremony = {
    id: EVENT,
    name: "Ceremony",
    date: null,
    startTime: null,
    timeZone: "Europe/London",
    place: null,
    note: null,
    questions: [],
    people: [john, guest],
  };
  const party: PartyRsvp = { partyId: PARTY, names: ["John Smith"], events: [ceremony] };
  const newParty: PartyRsvp = { ...party, events: [{ ...ceremony, name: "Blessing" }] };

  const johnField = attendField(EVENT, JOHN);
  const guestField = attendField(EVENT, PLUS_ONE);
  const fields = {
    party: PARTY,
    [johnField]: "yes",
    [guestField]: "no",
    [nameField(PLUS_ONE)]: "Sam Lee",
  };
  const body = {
    replies: [
      { event_id: EVENT, guest_id: JOHN, attending: true, answers: {} },
      { event_id: EVENT, guest_id: PLUS_ONE, attending: false, answers: {} },
    ],
    plus_one_names: [{ guest_id: PLUS_ONE, name: "Sam Lee" }],
  };

  const SAVED = "Thank you. We saved your reply.";
  const CHANGED = "The invitation changed. Check your reply and send it again.";
  const FAILED = "We could not save your reply. Try again.";

  const send = (values: Record<string, string> = fields, headers = NAME, target = app) =>
    post(target, "/to/alex-and-sam/_rsvp", values, headers);

  // The checked choices of a page, as `name=value`.
  const checked = (html: string) =>
    (html.match(/<input[^>]*checked=""[^>]*>/g) ?? []).map(
      (input) => `${/name="([^"]*)"/.exec(input)![1]}=${/value="([^"]*)"/.exec(input)![1]}`,
    );

  function expectTyped(html: string) {
    expect(checked(html)).toEqual([`${johnField}=yes`, `${guestField}=no`]);
    expect(html).toContain('value="Sam Lee"');
  }

  beforeEach(() => {
    guests.readRsvp.mockResolvedValue({ kind: "ok", value: party });
    guests.saveRsvp.mockResolvedValue({ kind: "ok", value: party });
  });

  it.each([
    ["name", NAME],
    ["link", LINK],
  ])("a_good_reply_redirects_to_the_thank_you: %s", async (_way, headers) => {
    const response = await send(fields, headers);

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/rsvp?sent=1");
    expectPrivate(response);
    expect(guests.saveRsvp.mock.calls).toEqual([["alex-and-sam", PARTY, body]]);

    const thanks = await app.request("/to/alex-and-sam/rsvp?sent=1", { headers });
    expectPrivate(thanks);
    expect(await thanks.text()).toContain(SAVED);
  });

  it("the_page_without_a_reply_has_no_thank_you", async () => {
    const response = await app.request("/to/alex-and-sam/rsvp", { headers: NAME });

    expect(await response.text()).not.toContain(SAVED);
  });

  it("a_form_of_a_different_party_saves_nothing", async () => {
    const response = await send({ ...fields, party: OTHER });
    const html = await response.text();

    expect(response.status).toBe(409);
    expectPrivate(response);
    expect(html).toContain(CHANGED);
    expect(html).toContain(`name="party" value="${PARTY}"`);
    expect(html).not.toContain(OTHER);
    // The typed values belong to other people.
    expect(checked(html)).toEqual([]);
    expect(html).not.toContain("Sam Lee");
    expect(guests.saveRsvp).not.toHaveBeenCalled();
    expect(guests.readRsvp.mock.calls).toEqual([["alex-and-sam", PARTY]]);
  });

  it("a_changed_invitation_shows_the_new_form", async () => {
    guests.saveRsvp.mockResolvedValue({ kind: "changed" });
    guests.readRsvp
      .mockResolvedValueOnce({ kind: "ok", value: party })
      .mockResolvedValueOnce({ kind: "ok", value: newParty });

    const response = await send();
    const html = await response.text();

    expect(response.status).toBe(409);
    expectPrivate(response);
    expect(html).toContain(CHANGED);
    expect(html).toContain("Blessing");
    expect(html).not.toContain(SAVED);
    expectTyped(html);
    expect(guests.readRsvp).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["unavailable", 503, { kind: "unavailable" }],
    ["rejected", 400, { kind: "rejected", problems: [] }],
  ] as const)("a_failed_save_keeps_the_typed_reply: %s", async (_kind, status, result) => {
    guests.saveRsvp.mockResolvedValue(result as Awaited<ReturnType<GuestApi["saveRsvp"]>>);

    const response = await send();
    const html = await response.text();

    expect(response.status).toBe(status);
    expectPrivate(response);
    expect(html).toContain(FAILED);
    expect(html).not.toContain(SAVED);
    expectTyped(html);
  });

  const EMPTY = "Choose Coming or Not coming, then send your reply.";

  it.each<[string, Record<string, string>]>([
    ["no field", { party: PARTY }],
    ["a blank name that did not change", { party: PARTY, [nameField(PLUS_ONE)]: "" }],
  ])("a_form_without_a_choice_saves_nothing: %s", async (_what, values) => {
    const response = await send(values);
    const html = await response.text();

    expect(response.status).toBe(400);
    expectPrivate(response);
    expect(html).toContain(EMPTY);
    expect(html).not.toContain("We saved your reply");
    expect(guests.saveRsvp).not.toHaveBeenCalled();
  });

  it("a_reply_for_some_people_is_saved", async () => {
    const response = await send({ party: PARTY, [johnField]: "yes" });

    expect(response.status).toBe(303);
    expect(guests.saveRsvp.mock.calls[0]![2]).toEqual({
      replies: [body.replies[0]],
      plus_one_names: [],
    });
  });

  // The couple named the plus one after the guest got the form.
  const couple = { ...guest, name: "Alex Roe" };
  const namedParty = { ...party, events: [{ ...ceremony, people: [john, couple] }] };
  const oldForm = {
    ...fields,
    [shownNameField(PLUS_ONE)]: "",
    [nameField(PLUS_ONE)]: "",
  };

  it("a_blank_field_of_an_old_form_does_not_remove_a_name", async () => {
    guests.readRsvp.mockResolvedValue({ kind: "ok", value: namedParty });

    await send(oldForm);

    expect(guests.saveRsvp.mock.calls[0]![2].plus_one_names).toEqual([]);
  });

  it("the_form_after_a_409_has_the_new_name", async () => {
    guests.readRsvp
      .mockResolvedValueOnce({ kind: "ok", value: party })
      .mockResolvedValueOnce({ kind: "ok", value: namedParty });
    guests.saveRsvp.mockResolvedValue({ kind: "changed" });

    const html = await (await send(oldForm)).text();

    expect(html).toContain(`name="${shownNameField(PLUS_ONE)}" value="Alex Roe"`);
    expect(html).toMatch(new RegExp(`name="${nameField(PLUS_ONE)}"[^>]*value="Alex Roe"`));
  });

  const blessing = { ...ceremony, id: "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e42", name: "Blessing" };
  const blessingField = attendField(blessing.id, JOHN);

  it.each<[string, PartyRsvp, Record<string, string>]>([
    ["a removed event", party, { ...fields, [blessingField]: "yes" }],
    [
      "a removed plus one name",
      { ...party, events: [{ ...ceremony, people: [john] }] },
      { party: PARTY, [johnField]: "yes", [nameField(PLUS_ONE)]: "Sam Lee" },
    ],
    ["no event left", { ...party, events: [] }, fields],
  ])("a_removed_invite_saves_nothing: %s", async (_what, current, values) => {
    guests.readRsvp.mockResolvedValue({ kind: "ok", value: current });

    const response = await send(values);
    const html = await response.text();

    expect(response.status).toBe(409);
    expectPrivate(response);
    expect(html).toContain(CHANGED);
    expect(html).not.toContain("We saved your reply");
    expect(guests.saveRsvp).not.toHaveBeenCalled();
    expect(guests.readRsvp).toHaveBeenCalledTimes(1);
  });

  it("a_removed_invite_keeps_the_choices_of_the_other_events", async () => {
    const response = await send({ ...fields, [blessingField]: "no" });

    expectTyped(await response.text());
  });

  it("the_typed_name_moves_to_the_new_first_event", async () => {
    const plusOneAt = (...events: (typeof ceremony)[]) => ({ ...party, events });
    guests.readRsvp
      .mockResolvedValueOnce({ kind: "ok", value: plusOneAt(ceremony, blessing) })
      .mockResolvedValueOnce({ kind: "ok", value: plusOneAt(blessing) });
    guests.saveRsvp.mockResolvedValue({ kind: "changed" });

    const response = await send();
    const html = await response.text();

    expect(response.status).toBe(409);
    expect(html).not.toContain("Ceremony");
    expect(html).toContain(`name="${nameField(PLUS_ONE)}"`);
    expect(html).toContain('value="Sam Lee"');
  });

  describe("with questions", () => {
    const FOOD = "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e51";
    const MEAL = "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e52";
    const BEEF = "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e61";
    const food = {
      id: FOOD,
      kind: "text" as const,
      label: "Food you cannot eat",
      required: true,
      options: [],
    };
    const meal = {
      id: MEAL,
      kind: "choice" as const,
      label: "Your meal",
      required: true,
      options: [{ id: BEEF, label: "Beef" }],
    };
    const asked: PartyRsvp = {
      ...party,
      events: [{ ...ceremony, questions: [food, meal] }],
    };
    const johnFood = answerField(EVENT, JOHN, FOOD);
    const johnMeal = answerField(EVENT, JOHN, MEAL);
    const guestFood = answerField(EVENT, PLUS_ONE, FOOD);
    // The plus one does not come. The form keeps the typed answer of that person also.
    const answers = { [johnFood]: "<b>nuts</b>", [johnMeal]: BEEF, [guestFood]: "Kiwi" };
    const values = { ...fields, ...answers };

    function expectAnswers(html: string) {
      expectTyped(html);
      expect(html).toContain('value="&lt;b&gt;nuts&lt;/b&gt;"');
      expect(html).not.toContain("<b>nuts");
      expect(html).toContain('value="Kiwi"');
    }
    const selectedBeef = new RegExp(`<option value="${BEEF}" selected="">`);

    beforeEach(() => {
      guests.readRsvp.mockResolvedValue({ kind: "ok", value: asked });
      guests.saveRsvp.mockResolvedValue({ kind: "ok", value: asked });
    });

    it("saves_the_answers_of_the_guests_who_come", async () => {
      const response = await send(values);

      expect(response.status).toBe(303);
      expect(guests.saveRsvp.mock.calls[0]![2].replies).toEqual([
        { ...body.replies[0], answers: { [FOOD]: "<b>nuts</b>", [MEAL]: BEEF } },
        body.replies[1],
      ]);
    });

    const problem = (guestId: string, questionId: string, code: string) => ({
      eventId: EVENT,
      guestId,
      questionId,
      code,
    });

    it("shows_the_problems_with_the_typed_values", async () => {
      guests.saveRsvp.mockResolvedValue({
        kind: "rejected",
        problems: [problem(JOHN, FOOD, "too_long"), problem(JOHN, MEAL, "required")],
      });

      const response = await send(values);
      const html = await response.text();

      expect(response.status).toBe(400);
      expectPrivate(response);
      expect(html).toContain("We did not save your reply. Check the answers below.");
      expect(html).not.toContain(FAILED);
      expect(html).toContain("Use 500 characters or less.");
      expect(html).toContain("Pick one.");
      expect(html.match(/aria-invalid="true"/g)).toHaveLength(2);
      expectAnswers(html);
      expect(html).toMatch(selectedBeef);
    });

    it("shows_the_check_notice_for_a_problem_without_a_field", async () => {
      guests.saveRsvp.mockResolvedValue({
        kind: "rejected",
        problems: [problem(JOHN, OTHER, "required")],
      });

      const response = await send(values);
      const html = await response.text();

      expect(response.status).toBe(400);
      expect(html).toContain("We did not save your reply. Check the answers below.");
    });

    it("a_deleted_question_shows_the_new_form_with_the_other_answers", async () => {
      const next = { ...asked, events: [{ ...ceremony, questions: [food] }] };
      guests.readRsvp.mockResolvedValue({ kind: "ok", value: next });

      const response = await send(values);
      const html = await response.text();

      expect(response.status).toBe(409);
      expectPrivate(response);
      expect(html).toContain(CHANGED);
      expect(html).not.toContain("Your meal");
      expectAnswers(html);
      expect(guests.saveRsvp).not.toHaveBeenCalled();
    });

    it("a_question_that_goes_at_the_save_shows_the_new_form", async () => {
      const next = { ...asked, events: [{ ...ceremony, questions: [food] }] };
      guests.saveRsvp.mockResolvedValue({ kind: "changed" });
      guests.readRsvp
        .mockResolvedValueOnce({ kind: "ok", value: asked })
        .mockResolvedValueOnce({ kind: "ok", value: next });

      const response = await send(values);
      const html = await response.text();

      expect(response.status).toBe(409);
      expect(html).toContain(CHANGED);
      expect(html).not.toContain("Your meal");
      expectAnswers(html);
    });

    it("keeps_the_typed_answers_if_the_save_fails", async () => {
      guests.saveRsvp.mockResolvedValue({ kind: "unavailable" });

      const response = await send(values);
      const html = await response.text();

      expect(response.status).toBe(503);
      expect(html).toContain(FAILED);
      expectAnswers(html);
      expect(html).toMatch(selectedBeef);
    });

    it("keeps_the_typed_answers_of_a_form_without_a_choice", async () => {
      const response = await send({ party: PARTY, ...answers });
      const html = await response.text();

      expect(response.status).toBe(400);
      expect(html).toContain(EMPTY);
      expect(html).toContain('value="Kiwi"');
      expect(html).toMatch(selectedBeef);
      expect(guests.saveRsvp).not.toHaveBeenCalled();
    });

    // The form is older than the question. A save would delete the answer of a different guest.
    it.each([
      ["optional", false],
      ["required", true],
    ])("a_form_without_a_new_question_saves_nothing: %s", async (_what, required) => {
      const diet = { ...food, id: OTHER, label: "Dietary needs", required };
      const next = { ...asked, events: [{ ...ceremony, questions: [food, meal, diet] }] };
      guests.readRsvp.mockResolvedValue({ kind: "ok", value: next });

      const response = await send(values);
      const html = await response.text();

      expect(response.status).toBe(409);
      expectPrivate(response);
      expect(html).toContain(CHANGED);
      expect(html).toContain("Dietary needs");
      expectAnswers(html);
      expect(guests.saveRsvp).not.toHaveBeenCalled();
    });

    // A browser without `:has()` shows the questions before the guest makes a choice.
    it.each<[string, Record<string, string>]>([
      ["a different person has a choice", { [johnField]: "yes", [johnMeal]: BEEF }],
      ["only the name of the plus one changed", { [nameField(PLUS_ONE)]: "Sam Lee" }],
    ])("an_answer_without_a_choice_saves_nothing: %s", async (_what, others) => {
      const typedAnswers = { [johnFood]: "", [johnMeal]: "", [guestFood]: "Vegan" };

      const response = await send({ party: PARTY, ...typedAnswers, ...others });
      const html = await response.text();

      expect(response.status).toBe(400);
      expectPrivate(response);
      expect(html).toContain(EMPTY);
      expect(html).toContain('value="Vegan"');
      for (const value of Object.values(others)) {
        if (value === "Sam Lee") expect(html).toContain('value="Sam Lee"');
        if (value === "yes") expect(checked(html)).toEqual([`${johnField}=yes`]);
        if (value === BEEF) expect(html).toMatch(selectedBeef);
      }
      expect(guests.saveRsvp).not.toHaveBeenCalled();
    });

    it("the_changed_invitation_comes_before_the_missing_choice", async () => {
      const response = await send({ party: PARTY, [johnField]: "yes", [guestFood]: "Vegan" });
      const html = await response.text();

      expect(response.status).toBe(409);
      expect(html).toContain(CHANGED);
      expect(guests.saveRsvp).not.toHaveBeenCalled();
    });

    it("a_large_party_can_answer_twenty_questions", async () => {
      const people = Array.from({ length: 50 }, () => ({ ...john, guestId: randomUUID() }));
      const questions = Array.from({ length: 20 }, () => ({ ...meal, id: randomUUID() }));
      const events = Array.from({ length: 10 }, () => ({
        ...ceremony,
        id: randomUUID(),
        questions,
        people,
      }));
      guests.readRsvp.mockResolvedValue({ kind: "ok", value: { ...party, events } });
      const large: Record<string, string> = { party: PARTY };
      for (const event of events) {
        for (const { guestId } of people) {
          large[attendField(event.id, guestId)] = "yes";
          for (const { id } of questions) large[answerField(event.id, guestId, id)] = BEEF;
        }
      }

      const response = await send(large);

      expect(response.status).toBe(303);
      expect(Object.keys(guests.saveRsvp.mock.calls[0]![2].replies[499]!.answers)).toHaveLength(20);
    });
  });

  it("a_large_party_can_reply", async () => {
    const people = Array.from({ length: 50 }, () => ({ ...john, guestId: randomUUID() }));
    const events = Array.from({ length: 10 }, () => ({ ...ceremony, id: randomUUID(), people }));
    guests.readRsvp.mockResolvedValue({ kind: "ok", value: { ...party, events } });
    const large: Record<string, string> = { party: PARTY };
    for (const event of events) {
      for (const { guestId } of people) large[attendField(event.id, guestId)] = "yes";
    }

    const response = await send(large);

    expect(response.status).toBe(303);
    expect(guests.saveRsvp.mock.calls[0]![2].replies).toHaveLength(500);
  });

  it.each([
    ["no cookie", { Cookie: "" }, () => {}],
    ["the party is gone", NAME, () => guests.readRsvp.mockResolvedValue({ kind: "missing" })],
    ["the link is gone", LINK, () => guests.partyByToken.mockResolvedValue({ kind: "missing" })],
  ])("without_a_party_goes_to_the_rsvp_page: %s", async (_what, headers, arrange) => {
    arrange();

    const response = await send(fields, headers);

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/rsvp");
    expectPrivate(response);
    expect(guests.saveRsvp).not.toHaveBeenCalled();
  });

  it("a_party_that_is_gone_at_the_save_goes_to_the_rsvp_page", async () => {
    guests.saveRsvp.mockResolvedValue({ kind: "missing" });

    const response = await send();

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/rsvp");
  });

  it.each([
    ["partyByToken", LINK, () => guests.partyByToken.mockResolvedValue({ kind: "unavailable" })],
    ["readRsvp", NAME, () => guests.readRsvp.mockResolvedValue({ kind: "unavailable" })],
    [
      "the second readRsvp",
      NAME,
      () => {
        guests.saveRsvp.mockResolvedValue({ kind: "changed" });
        guests.readRsvp
          .mockResolvedValueOnce({ kind: "ok", value: party })
          .mockResolvedValueOnce({ kind: "unavailable" });
      },
    ],
  ])("shows_the_503_page_if %s fails", async (_what, headers, arrange) => {
    arrange();

    const response = await send(fields, headers);

    expectUnavailable(response);
    expect(await response.text()).toContain("We cannot show this page now");
  });
});

describe.each([
  ["_find", 200, 16],
  ["_pick", 303, 16],
  ["_forget", 303, 16],
  ["_rsvp", 303, 2048],
])("the form %s", (action, status, maxKiB) => {
  const path = `/to/alex-and-sam/${action}`;
  const fields = { name: "John Smith", party: PARTY };

  it("gives_the_gate_page_without_access", async () => {
    const response = await post(locked, path, fields, NAME);
    const html = await response.text();

    expectPrivate(response);
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect(html).toContain("Welcome, friends");
    // The gate form must not show the address of the RSVP page.
    expect(html).toContain('name="page" value=""');
    expectNoApiCall();
  });

  it("gets_the_access_of_a_good_gate_cookie", async () => {
    const response = await post(locked, path, fields, GATE);

    expect(response.status).toBe(status);
    expectPrivate(response);
    expect(await response.text()).not.toContain("Welcome, friends");
  });

  it("is_private_if_the_access_check_fails", async () => {
    guests.partyByToken.mockResolvedValue({ kind: "unavailable" });

    expectUnavailable(await post(locked, path, fields, LINK));
  });

  it("gives_404_without_an_rsvp_page", async () => {
    const response = await post(appWith(noRsvp), path, fields);

    expect(response.status).toBe(404);
    expectPrivate(response);
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expectNoApiCall();
  });

  it("gives_a_private_404_for_a_site_that_is_not_there", async () => {
    const getSite: SiteSource = async () => ({ kind: "missing" });
    const missing = createApp({ getSite, guests, assets, version: "build-1" });

    const response = await post(missing, path, fields);

    expect(response.status).toBe(404);
    expectPrivate(response);
  });

  it("goes_to_the_site_for_a_get", async () => {
    const response = await app.request(path);

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam");
  });

  it("does_not_accept_a_large_form", async () => {
    const response = await post(app, path, { name: "a".repeat(maxKiB * 1024) });

    expect(response.status).toBe(413);
    expectPrivate(response);
    expectNoApiCall();
  });
});
