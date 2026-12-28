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

// Gives the rule that the slug breaks, or null for a valid slug.
// The API trims the slug and makes it lower case. Do this before you call the function.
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
