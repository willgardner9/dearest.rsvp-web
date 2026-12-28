import { isSafeHref } from "@dearest/blocks";

const EMAIL = /^[^\s@/:?#]+@[^\s@/:?#]+\.[^\s@/:?#]+$/;
// A domain name with a dot, then an optional port, path, query or fragment.
const DOMAIN = /^([\p{L}\p{N}-]+\.)+\p{L}{2,}(:\d+)?([/?#]\S*)?$/u;

/** Changes the text that a user typed to a safe link address. Gives `null` if it cannot. */
export function normalizeHref(input: string): string | null {
  const text = input.trim();
  if (isSafeHref(text)) return text;
  if (EMAIL.test(text)) return `mailto:${text}`;
  if (DOMAIN.test(text)) return `https://${text}`;
  return null;
}
