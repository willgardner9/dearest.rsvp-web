import type { SitePageData } from "@dearest/blocks";
import { Stack, Text, TextInput } from "@mantine/core";
import { useState } from "react";
import { siteUrl } from "../slug";

// The name and the link of a page. The fields keep their own text, because a bad
// value stays in the field and not in the draft. Give each page a new `key`.
export function PageSettings({
  page,
  siteSlug,
  slugError,
  onRename,
  onSlugChange,
}: {
  page: SitePageData;
  siteSlug: string;
  slugError: (slug: string) => string | null;
  onRename: (title: string) => void;
  onSlugChange: (slug: string) => void;
}) {
  const [name, setName] = useState(page.title);
  const [link, setLink] = useState(page.slug);
  const [linkError, setLinkError] = useState<string | null>(null);

  const changeName = (value: string) => {
    setName(value);
    if (value.trim()) onRename(value);
  };

  const changeLink = (value: string) => {
    setLink(value);
    const slug = value.trim().toLowerCase();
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
        error={name.trim() ? null : "Enter a page name."}
        onChange={(event) => changeName(event.currentTarget.value)}
      />
      <div>
        <TextInput
          label="Page link"
          description="Links you already sent to this page will stop working."
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={link}
          error={linkError}
          onChange={(event) => changeLink(event.currentTarget.value)}
        />
        {/* This is the link of the saved value, not of the text in the field. */}
        <Text size="sm" c="dimmed" mt={4} style={{ overflowWrap: "anywhere" }}>
          {siteUrl(siteSlug)}/{page.slug}
        </Text>
      </div>
    </Stack>
  );
}
