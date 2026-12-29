import type { PublishedSite } from "./siteSource";

const normalize = (text: string) => text.normalize("NFC").trim().toLowerCase();

/**
 * Tell if the text is the password of the site. The check ignores case and the spaces at each end.
 * WARNING: A blank password of the site must match no text, so that the site stays locked.
 */
export function isPassword(site: PublishedSite, given: string | undefined): boolean {
  const password = normalize(site.password ?? "");
  return password !== "" && given !== undefined && normalize(given) === password;
}
