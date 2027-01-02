// The cookie that tells which party a guest is. Only the server reads it.

export const PARTY_COOKIE = "dearest_party";

export type KnownParty = { way: "link"; token: string } | { way: "name"; partyId: string };

const TOKEN = /^[A-Za-z0-9_-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isToken = (text: string) => TOKEN.test(text);
export const isPartyId = (text: string) => UUID.test(text);

export function writeParty(party: KnownParty): string {
  return party.way === "link" ? `link.${party.token}` : `name.${party.partyId}`;
}

/** Give `null` for a text that `writeParty` cannot write. A visitor can change a cookie. */
export function readParty(text: string | undefined): KnownParty | null {
  const [, way, value] = /^(link|name)\.(.*)$/.exec(text ?? "") ?? [];
  if (way === "link" && isToken(value!)) return { way, token: value! };
  if (way === "name" && isPartyId(value!)) return { way, partyId: value! };
  return null;
}
