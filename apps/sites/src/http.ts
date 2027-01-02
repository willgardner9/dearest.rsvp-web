// The values that the routes of the guest sites use together.

export const COOKIE_SECONDS = 90 * 24 * 60 * 60;
export const MAX_FORM_BYTES = 16 * 1024;
// The gate page and the pages behind it. No cache keeps them, and no search engine shows them.
export const PRIVATE_HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

// The attributes of the cookies of one site.
export const cookieOptions = (slug: string) =>
  ({
    path: `/to/${slug}`,
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    maxAge: COOKIE_SECONDS,
  }) as const;

export const hrefOf = (slug: string, pageSlug: string) =>
  pageSlug ? `/to/${slug}/${pageSlug}` : `/to/${slug}`;
