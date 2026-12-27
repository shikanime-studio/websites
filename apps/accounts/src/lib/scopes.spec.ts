import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogs } from "../i18n/messages";
import { scopeWords } from "./scopes";

const known = ["openid", "profile", "email", "offline_access"];

describe("the words for a scope", () => {
  it("are there for the ones the Accounts Center gives", () => {
    for (const scope of known) {
      expect(catalogs.en).toHaveProperty([scopeWords(scope) ?? "none"]);
    }
    expect(catalogs.en["scope.openid"]).toBe("Confirm your identity");
  });

  it("are none for any other", async () => {
    await fc.assert(
      fc.property(fc.string(), (scope) => {
        fc.pre(!known.includes(scope));
        expect(scopeWords(scope)).toBeUndefined();
      }),
    );
    expect(scopeWords("toString")).toBeUndefined();
  });
});
