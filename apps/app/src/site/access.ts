// The API accepts a password of 1 to 100 characters.
const MAX_PASSWORD_LENGTH = 100;

// Gives the rule that the password breaks, or null for a valid password.
// The API trims the password and counts the Unicode code points.
export function passwordError(text: string): string | null {
  const length = [...text.trim()].length;
  if (length === 0) return "Enter a password.";
  if (length > MAX_PASSWORD_LENGTH) return `Use ${MAX_PASSWORD_LENGTH} characters or less.`;
  return null;
}

// The option that the page selects for the level of a site, or "" for no option. The API
// can have a level that the page does not offer, so the check takes any text.
export function levelOption(level: string): "open" | "password" | "" {
  return level === "open" || level === "password" ? level : "";
}
