import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hasDrive, ownersIn } from "./drive-owner";

describe("who has a drive", () => {
  it("knows an owner by a checked address, and nothing like it", async () => {
    await fc.assert(
      fc.property(fc.emailAddress(), fc.emailAddress(), (email, other) => {
        const user = { email, emailVerified: true };
        const isSame = email.toLowerCase() === other.toLowerCase();
        expect(hasDrive(user, ownersIn(` ${email.toUpperCase()} ,`))).toBe(
          true,
        );
        expect(hasDrive(user, ownersIn(`${other}, x${email}, ${email}x`))).toBe(
          isSame,
        );
        expect(
          hasDrive({ ...user, emailVerified: false }, ownersIn(email)),
        ).toBe(false);
        expect(hasDrive({ ...user, email: "" }, ownersIn(","))).toBe(false);
      }),
    );
  });
});
