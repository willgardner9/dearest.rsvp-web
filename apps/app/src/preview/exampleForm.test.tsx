import type { SiteDocument } from "@dearest/blocks";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { exampleForm } from "./exampleForm";

const home = { id: "p1", kind: "page", slug: "", title: "Home", blocks: [] };
const rsvp = { id: "p2", kind: "rsvp", slug: "rsvp", title: "RSVP", blocks: [] };
const document: SiteDocument = { schemaVersion: 1, pages: [home, rsvp] };

describe("exampleForm", () => {
  it("shows_an_inert_form_on_the_rsvp_page", () => {
    const html = renderToStaticMarkup(exampleForm(document, rsvp));

    expect(html).toMatch(/^<div inert="">/);
    expect(html).toContain("Send reply");
  });

  it("shows_nothing_on_a_different_page", () => {
    expect(exampleForm(document, home)).toBeUndefined();
    expect(exampleForm(document, undefined)).toBeUndefined();
  });
});
