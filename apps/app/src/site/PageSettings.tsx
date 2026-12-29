import type { SitePageData } from "@dearest/blocks";
import { Stack, Text, TextInput } from "@mantine/core";
import { useRef, useState } from "react";
import { normalizeSlug, siteUrl, slugChanged } from "../slug";
import { PAGE_NAME_ERROR } from "./pages";

// The name and the link of a page. The fields keep their own text, because a bad
// value stays in the field and not in the draft. If the couple leaves a field with a
// bad value, the draft gets back the value that it had before. Give each page a new `key`.
export function PageSettings({
  page,
  siteSlug,
  savedSlug,
  slugError,
  onRename,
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
  onRename: (title: string) => void;
  onSlugChange: (slug: string) => void;
}) {
  const [name, setName] = useState(page.title);
  const [link, setLink] = useState(page.slug);
  const [linkError, setLinkError] = useState<string | null>(null);

  // The values of the draft when the fields got the focus. Each good value goes to the
  // draft during an edit, so the draft can have only a part of a new value.
  const firstName = useRef(page.title);
  const firstSlug = useRef(page.slug);
  // True after the window lost the focus. The field then keeps the focus, and it gets
  // a new focus event when the couple comes back.
  const windowLeft = useRef(false);

  const enter = (remember: () => void) => {
    if (!windowLeft.current) remember();
  };

  const leave = (field: HTMLInputElement, restore: () => void) => {
    windowLeft.current = document.activeElement === field;
    if (!windowLeft.current) restore();
  };

  const leaveName = () => {
    if (!name.trim()) onRename(firstName.current);
  };

  const leaveLink = () => {
    if (linkError) onSlugChange(firstSlug.current);
    else setLink(normalizeSlug(link));
  };

  const changeName = (value: string) => {
    setName(value);
    if (value.trim()) onRename(value);
  };

  const changeLink = (value: string) => {
    setLink(value);
    const slug = normalizeSlug(value);
    const error = slugError(slug);
    setLinkError(error);
    if (!error) onSlugChange(slug);
  };

  return (
    <Stack gap="xs">
      <TextInput
        label="Page name"
        maxLength={60}
        value={name}
        error={name.trim() ? null : PAGE_NAME_ERROR}
        onChange={(event) => changeName(event.currentTarget.value)}
        onFocus={() => enter(() => (firstName.current = page.title))}
        onBlur={(event) => leave(event.currentTarget, leaveName)}
      />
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
          onFocus={() => enter(() => (firstSlug.current = page.slug))}
          onBlur={(event) => leave(event.currentTarget, leaveLink)}
        />
        {/* This is the link of the saved value, not of the text in the field. */}
        <Text size="sm" c="dimmed" mt={4} style={{ overflowWrap: "anywhere" }}>
          {siteUrl(siteSlug)}/{page.slug}
        </Text>
      </div>
    </Stack>
  );
}
