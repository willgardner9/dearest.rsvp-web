import type { SitePageData } from "@dearest/blocks";
import { Text, TextInput } from "@mantine/core";
import { useRef, useState } from "react";
import { normalizeSlug, siteUrl, slugChanged } from "../slug";

// The link of a page. The field keeps its own text, because a bad value stays in the
// field and not in the draft. If the couple leaves the field with a bad value, the
// draft gets back the value that it had before. Give each page a new `key`.
export function PageSettings({
  page,
  siteSlug,
  savedSlug,
  slugError,
  onSlugChange,
}: {
  page: SitePageData;
  siteSlug: string;
  /**
   * The link of the page at the last publish, or when the editor started.
   * `undefined` for a new page.
   */
  savedSlug: string | undefined;
  slugError: (slug: string) => string | null;
  onSlugChange: (slug: string) => void;
}) {
  const [link, setLink] = useState(page.slug);
  const [linkError, setLinkError] = useState<string | null>(null);

  // The value of the draft when the field got the focus. Each good value goes to the
  // draft during an edit, so the draft can have only a part of a new value.
  const firstSlug = useRef(page.slug);
  // True after the window lost the focus. The field then keeps the focus, and it gets
  // a new focus event when the couple comes back.
  const windowLeft = useRef(false);

  const enter = () => {
    if (!windowLeft.current) firstSlug.current = page.slug;
  };

  const leave = (field: HTMLInputElement) => {
    windowLeft.current = document.activeElement === field;
    if (windowLeft.current) return;
    if (linkError) onSlugChange(firstSlug.current);
    else setLink(normalizeSlug(link));
  };

  const changeLink = (value: string) => {
    setLink(value);
    const slug = normalizeSlug(value);
    const error = slugError(slug);
    setLinkError(error);
    if (!error) onSlugChange(slug);
  };

  return (
    <div>
      <TextInput
        label="Page link"
        description={
          slugChanged(link, savedSlug)
            ? "Links you already sent to this page will stop working."
            : undefined
        }
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={link}
        error={linkError}
        onChange={(event) => changeLink(event.currentTarget.value)}
        onFocus={enter}
        onBlur={(event) => leave(event.currentTarget)}
      />
      {/* This is the link of the saved value, not of the text in the field. */}
      <Text size="sm" c="dimmed" mt={4} style={{ overflowWrap: "anywhere" }}>
        {siteUrl(siteSlug)}/{page.slug}
      </Text>
    </div>
  );
}
