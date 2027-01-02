import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { RsvpPart } from "./RsvpPart";
import type { PartyRsvp, RsvpEvent, RsvpPerson, RsvpView } from "./rsvpText";

const actions = { find: "/x/_find", pick: "/x/_pick", forget: "/x/_forget", save: "/x/_save" };

const render = (view: RsvpView) => renderToStaticMarkup(<RsvpPart view={view} actions={actions} />);

const john: RsvpPerson = { guestId: "g1", name: "John Smith", plusOneOf: null, attending: true };
const priya: RsvpPerson = { guestId: "g2", name: "Priya Patel", plusOneOf: null, attending: null };
const plusOne: RsvpPerson = {
  guestId: "g3",
  name: null,
  plusOneOf: "John Smith",
  attending: false,
};
const ceremony: RsvpEvent = {
  id: "e1",
  name: "Ceremony",
  date: "2027-06-12",
  startTime: "14:00",
  timeZone: "Europe/London",
  place: "The Chapel",
  note: "Come early.",
  people: [john, priya],
};
const reception: RsvpEvent = {
  ...ceremony,
  id: "e2",
  name: "Reception",
  note: null,
  people: [john, plusOne],
};
const dinner: RsvpEvent = { ...reception, id: "e3", name: "Dinner", people: [plusOne] };
const rsvp: PartyRsvp = {
  partyId: "party1",
  names: ["John Smith", "Priya Patel"],
  events: [ceremony, reception, dinner],
};

const form = (extra: Partial<Extract<RsvpView, { kind: "form" }>> = {}) =>
  render({ kind: "form", rsvp, ...extra });

const formOf = (html: string, action: string) =>
  html.match(new RegExp(`<form [^>]*action="${action}"[^>]*>.*?</form>`))![0];
const inputs = (html: string, name: string) =>
  [...html.matchAll(/<input [^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => tag.includes(`name="${name}"`));
const checked = (html: string, name: string) =>
  inputs(html, name)
    .filter((tag) => tag.includes('checked=""'))
    .map((tag) => tag.match(/value="([^"]*)"/)![1]);
const legends = (html: string) =>
  [...html.matchAll(/<legend[^>]*>(.*?)<\/legend>/g)].map((match) => match[1]);

describe("RsvpPart find", () => {
  it("shows_the_search_form", () => {
    const html = render({ kind: "find" });
    const search = formOf(html, "/x/_find");

    expect(search).toContain('method="post"');
    expect(search).toMatch(/<label[^>]*>Your full name<input /);
    expect(inputs(search, "name")[0]).toContain('required=""');
    expect(search).toMatch(/<button type="submit"[^>]*>Find my invitation<\/button>/);
    expect(html).not.toContain('role="alert"');
  });

  it("shows_that_no_name_matches", () => {
    const html = render({ kind: "find", name: "Jon Smith", notFound: true });

    expect(html).toMatch(
      /<p [^>]*role="alert"[^>]*>We cannot find that name\. Try your full name as on the invitation\.<\/p>/,
    );
    expect(inputs(html, "name")[0]).toContain('value="Jon Smith"');
    expect(inputs(html, "name")[0]).toContain('aria-invalid="true"');
  });
});

describe("RsvpPart pick", () => {
  it("shows_a_button_for_each_party", () => {
    const html = render({
      kind: "pick",
      parties: [
        { id: "party1", names: ["John Smith", "Priya Patel"] },
        { id: "party2", names: ["John Smith"] },
      ],
    });
    const pick = formOf(html, "/x/_pick");

    expect(html).toContain("More than one invitation has that name. Which is yours?");
    expect(pick).toContain('method="post"');
    const buttons = [...pick.matchAll(/<button ([^>]*)>(.*?)<\/button>/g)];
    expect(buttons.map((match) => match[2])).toEqual(["John Smith and Priya Patel", "John Smith"]);
    for (const [index, [, attributes]] of buttons.entries()) {
      expect(attributes).toContain('type="submit"');
      expect(attributes).toContain('name="party"');
      expect(attributes).toContain(`value="party${index + 1}"`);
    }
  });
});

describe("RsvpPart form", () => {
  it("shows_the_names_and_a_separate_form_to_forget_the_party", () => {
    const html = form();

    expect(html).toContain("Reply for John Smith and Priya Patel");
    expect(formOf(html, "/x/_forget")).toMatch(
      /^<form [^>]*method="post"[^>]*><button type="submit"[^>]*>Not you\?<\/button><\/form>$/,
    );
    const reply = formOf(html, "/x/_save");
    expect(reply).toContain('method="post"');
    expect(reply).not.toContain("Not you?");
    expect(reply.match(/<form /g)).toHaveLength(1);
    expect(inputs(reply, "party")[0]).toContain('type="hidden"');
    expect(inputs(reply, "party")[0]).toContain('value="party1"');
    expect(reply).toMatch(/<button type="submit"[^>]*>Send reply<\/button>/);
  });

  it("shows_the_name_the_line_and_the_note_of_each_event", () => {
    const html = form();

    expect(html).toMatch(/<h3[^>]*>Ceremony<\/h3>/);
    expect(html).toContain("Sat 12 Jun · 14:00 · The Chapel");
    expect(html).toContain("Come early.");
  });

  it("groups_the_choices_of_each_person_below_the_name", () => {
    const html = form();

    expect(legends(html)).toEqual([
      "John Smith",
      "Priya Patel",
      "John Smith",
      "Guest of John Smith",
      "Guest of John Smith",
    ]);
    expect(html).toMatch(/<input [^>]*value="yes"[^>]*\/>Coming<\/label>/);
    expect(html).toMatch(/<input [^>]*value="no"[^>]*\/>Not coming<\/label>/);
  });

  it("checks_the_saved_reply", () => {
    const html = form();

    expect(checked(html, "a:e1:g1")).toEqual(["yes"]);
    expect(checked(html, "a:e1:g2")).toEqual([]);
    expect(checked(html, "a:e2:g3")).toEqual(["no"]);
  });

  it("keeps_what_the_guest_typed", () => {
    const html = form({ typed: { "a:e1:g1": "no", "a:e1:g2": "yes", "n:g3": "Mary" } });

    expect(checked(html, "a:e1:g1")).toEqual(["no"]);
    expect(checked(html, "a:e1:g2")).toEqual(["yes"]);
    expect(inputs(html, "n:g3")[0]).toContain('value="Mary"');
  });

  it("asks_for_the_name_of_a_plus_one_at_the_first_event_only", () => {
    const html = form();
    const fields = inputs(html, "n:g3");

    expect(fields).toHaveLength(1);
    const id = fields[0].match(/aria-describedby="([^"]+)"/)![1];
    expect(html).toContain(`id="${id}"`);
    expect(html).toContain("You can add this later");
    expect(html.indexOf('name="n:g3"')).toBeGreaterThan(html.indexOf(">Reception<"));
    expect(html.indexOf('name="n:g3"')).toBeLessThan(html.indexOf(">Dinner<"));
    expect(html).toMatch(/<label[^>]*>Name<input /);
    expect(inputs(html, "n:g1")).toHaveLength(0);
  });

  it("shows_the_saved_name_of_a_plus_one", () => {
    const named = { ...plusOne, name: "Mary Jones" };
    const html = render({
      kind: "form",
      rsvp: { ...rsvp, events: [{ ...reception, people: [named] }] },
    });

    expect(legends(html)).toEqual(["Mary Jones"]);
    expect(inputs(html, "n:g3")[0]).toContain('value="Mary Jones"');
  });

  it("keeps_a_blank_name_that_the_guest_typed", () => {
    const named = { ...plusOne, name: "Mary Jones" };
    const html = render({
      kind: "form",
      rsvp: { ...rsvp, events: [{ ...reception, people: [named] }] },
      typed: { "n:g3": "" },
    });

    expect(inputs(html, "n:g3")[0]).toContain('value=""');
  });

  // The guest site compares the typed name with this value.
  it("keeps_the_saved_name_in_a_hidden_field", () => {
    const named = { ...plusOne, name: "Mary Jones" };
    const html = render({
      kind: "form",
      rsvp: { ...rsvp, events: [{ ...reception, people: [named] }] },
      typed: { "n:g3": "Mary" },
    });

    expect(inputs(html, "s:g3")).toEqual(['<input type="hidden" name="s:g3" value="Mary Jones"/>']);
    expect(inputs(form(), "s:g3")).toEqual(['<input type="hidden" name="s:g3" value=""/>']);
  });

  it("limits_the_length_of_the_name", () => {
    expect(inputs(form(), "n:g3")[0].toLowerCase()).toContain('maxlength="100"');
  });

  it("shows_no_send_button_with_no_event", () => {
    const html = render({ kind: "form", rsvp: { ...rsvp, events: [] } });

    expect(html).toContain("There is nothing to reply to yet.");
    expect(html).not.toContain("Send reply");
    expect(html).toContain("Not you?");
  });

  it.each([
    ["saved", "status", "Thank you. We saved your reply."],
    ["changed", "alert", "The invitation changed. Check your reply and send it again."],
    ["failed", "alert", "We could not save your reply. Try again."],
    ["empty", "alert", "Choose Coming or Not coming, then send your reply."],
  ] as const)("shows_the_notice: %s", (notice, role, message) => {
    expect(form({ notice })).toMatch(new RegExp(`<p [^>]*role="${role}"[^>]*>${message}</p>`));
  });

  it("shows_no_notice_at_first", () => {
    const html = form();

    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('role="status"');
  });
});
