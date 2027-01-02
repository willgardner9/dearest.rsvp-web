import { Menu, Text } from "@mantine/core";
import { useClipboard } from "@mantine/hooks";
import { CheckIcon, LinkIcon } from "@phosphor-icons/react";
import { inviteUrl } from "../slug";

type Props = {
  /** `undefined` while the site loads, `null` with no site. */
  siteSlug: string | null | undefined;
  token: string;
};

/** The menu item that copies the invite link of a party. */
export function CopyLink({ siteSlug, token }: Props) {
  const clipboard = useClipboard({ timeout: 2000 });

  if (!siteSlug) {
    return (
      <Menu.Item leftSection={<LinkIcon />} disabled>
        {siteSlug === null ? "Copy link (set up your website first)" : "Copy link"}
      </Menu.Item>
    );
  }

  const url = inviteUrl(siteSlug, token);
  return (
    <>
      {/* The menu stays open, so the user sees the result. */}
      <Menu.Item
        leftSection={clipboard.copied ? <CheckIcon /> : <LinkIcon />}
        closeMenuOnClick={false}
        onClick={() => clipboard.copy(url)}
      >
        {clipboard.copied ? "Link copied" : "Copy link"}
      </Menu.Item>
      {clipboard.error && (
        <Text size="xs" px="sm" py={4} maw={280} style={{ wordBreak: "break-all" }} role="alert">
          Could not copy the link
          <br />
          {url}
        </Text>
      )}
    </>
  );
}
