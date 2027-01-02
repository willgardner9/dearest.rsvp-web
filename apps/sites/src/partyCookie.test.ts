import { describe, expect, it } from "vite-plus/test";
import { isPartyId, isToken, readParty, writeParty } from "./partyCookie";

const PARTY = "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e1f";

describe("partyCookie", () => {
  it("writes_and_reads_a_link", () => {
    expect(writeParty({ way: "link", token: "Ab_c-1" })).toBe("link.Ab_c-1");
    expect(readParty("link.Ab_c-1")).toEqual({ way: "link", token: "Ab_c-1" });
  });

  it("writes_and_reads_a_name", () => {
    expect(writeParty({ way: "name", partyId: PARTY })).toBe(`name.${PARTY}`);
    expect(readParty(`name.${PARTY}`)).toEqual({ way: "name", partyId: PARTY });
  });

  it.each([
    undefined,
    "",
    "link.",
    "link.a.b",
    "link.a b",
    "link.../x",
    `link.${"a".repeat(65)}`,
    "name.abc",
    `name.${PARTY}/rsvp`,
    `other.${PARTY}`,
    PARTY,
  ])("reads_no_party_from %s", (text) => {
    expect(readParty(text)).toBeNull();
  });

  it("checks_a_token_and_a_party_id", () => {
    expect(isToken("a".repeat(64))).toBe(true);
    expect(isToken("..")).toBe(false);
    expect(isPartyId(PARTY)).toBe(true);
    expect(isPartyId("..")).toBe(false);
  });
});
