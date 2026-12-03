import { describe, expect, it } from "vitest";
import { getAuthErrorMessage } from "./auth-errors";

describe("getAuthErrorMessage", () => {
  it("shows known API messages as-is", () => {
    expect(getAuthErrorMessage(new Error("Invalid username or password"))).toBe(
      "Invalid username or password",
    );
    expect(
      getAuthErrorMessage(
        new Error("Too many attempts. Please wait a minute and try again."),
      ),
    ).toBe("Too many attempts. Please wait a minute and try again.");
  });

  it("hides technical errors behind the generic message", () => {
    const generic = getAuthErrorMessage(new Error("HTTP 500"));
    expect(generic).not.toBe("HTTP 500");
    expect(getAuthErrorMessage(new Error("Failed to fetch"))).toBe(generic);
    expect(getAuthErrorMessage("nope")).toBe(generic);
  });
});
