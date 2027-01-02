// The API accepts a slug of 3 to 63 characters.
const MIN_LENGTH = 3;
const MAX_LENGTH = 63;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Makes a URL slug from a name, for example "Alex & Sam" gives "alex-and-sam".
// The slug of a wedding name is the first suggestion for the site. The slug of a page
// name is the link of the page. A short name can give a slug that `slugError` rejects.
export function slugFromText(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, MAX_LENGTH)
    .replace(/-+$/, "");
}

// The API does the same change to a slug before it saves the slug.
export function normalizeSlug(value: string): string {
  return value.trim().toLowerCase();
}

// Shows if a link field has a link that is different from the saved link.
// `undefined` means that nothing is saved.
export function slugChanged(value: string, saved: string | undefined): boolean {
  return saved !== undefined && normalizeSlug(value) !== saved;
}

// Gives the rule that the slug breaks, or null for a valid slug.
// Call `normalizeSlug` on the slug before you call this function.
export function slugError(slug: string): string | null {
  if (slug.length < MIN_LENGTH || slug.length > MAX_LENGTH) {
    return `Use ${MIN_LENGTH} to ${MAX_LENGTH} characters.`;
  }
  if (!SLUG_PATTERN.test(slug)) return "Use letters a to z, numbers and single hyphens.";
  return null;
}

// Gives the slug that the app header shows. `undefined` means that the site did not
// load yet, and gives "". `null` means that no site is saved.
export function headerSlug(site: { slug: string } | null | undefined, weddingName: string): string {
  if (site === undefined) return "";
  return site ? site.slug : slugFromText(weddingName);
}

// Gives the public address of the guest site.
export function siteUrl(slug: string): string {
  return `${import.meta.env.VITE_SITES_BASE_URL ?? ""}/${slug}`;
}

// Gives the link that tells the guest site which party the guest is in.
export function inviteUrl(slug: string, token: string): string {
  return `${siteUrl(slug)}?invite=${token}`;
}
