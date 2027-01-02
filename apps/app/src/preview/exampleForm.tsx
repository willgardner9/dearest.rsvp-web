import {
  EXAMPLE_RSVP,
  RsvpPart,
  rsvpPage,
  type SiteDocument,
  type SitePageData,
} from "@dearest/blocks";

/**
 * The example RSVP form below the blocks of the RSVP page, in each mode of the preview.
 * The form is `inert`, so nobody can use it. Other pages get nothing.
 */
export function exampleForm(document: SiteDocument, page: SitePageData | undefined) {
  if (!page || page.id !== rsvpPage(document)?.id) return undefined;
  return (
    <div inert>
      <RsvpPart
        view={{ kind: "form", rsvp: EXAMPLE_RSVP }}
        actions={{ find: "", pick: "", forget: "", save: "" }}
      />
    </div>
  );
}
