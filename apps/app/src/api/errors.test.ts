import { describe, expect, it } from "vite-plus/test";
import { ApiError } from "./client";
import { errorCode, errorMessage } from "./errors";

describe("errors", () => {
  it("maps_known_code", () => {
    const error = new ApiError(401, { error: "invalid_credentials" });
    expect(errorMessage(error)).toBe("The email or password is not correct.");
  });

  it("falls_back_for_unknown_code", () => {
    const error = new ApiError(500, { error: "internal" });
    expect(errorMessage(error)).toBe("Something went wrong. Try again.");
  });

  it("falls_back_for_non_api_error", () => {
    expect(errorMessage(new Error("network"))).toBe("Something went wrong. Try again.");
  });

  it("maps_slug_taken", () => {
    const error = new ApiError(409, { error: "slug_taken" });
    expect(errorMessage(error)).toBe("Another wedding uses this address. Choose a different one.");
  });

  it("maps_draft_conflict", () => {
    const error = new ApiError(409, { error: "draft_conflict" });
    expect(errorMessage(error)).toBe("Someone else changed the website. Load the latest version.");
  });

  it("maps_document_too_large", () => {
    const error = new ApiError(413, { error: "document_too_large" });
    expect(errorMessage(error)).toBe("The website is too large. Remove some text and try again.");
  });

  it("maps_unauthenticated", () => {
    const error = new ApiError(401, { error: "unauthenticated" });
    expect(errorMessage(error)).toBe(
      "Your session ended. Log in again in a new tab, then try again.",
    );
  });

  it("errorCode_reads_body", () => {
    expect(errorCode(new ApiError(409, { error: "email_taken" }))).toBe("email_taken");
    expect(errorCode(new ApiError(500, "oops"))).toBeNull();
    expect(errorCode(new Error("x"))).toBeNull();
  });

  it("messages_cover_known_codes_and_fall_back", () => {
    const fallback = "Something went wrong. Try again.";
    expect(errorMessage(new ApiError(401, { error: "invalid_credentials" }))).toBe(
      "The email or password is not correct.",
    );
    expect(errorMessage(new ApiError(400, { error: "not_a_real_code" }))).toBe(fallback);
    expect(errorCode(new ApiError(400, { error: "not_a_real_code" }))).toBeNull();
    expect(errorMessage(new ApiError(400, { message: "no error field" }))).toBe(fallback);
  });
});
