import { assistantScopes } from "@shikanime-studio/sdk/assistants";
import { studioScopes } from "@shikanime-studio/sdk/scopes";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogs } from "../i18n/messages";
import { scopeWords } from "./scopes";

const told = [...studioScopes, ...Object.values(assistantScopes)];

describe("the words for a scope", () => {
  it("are there for the ones that Accounts gives", () => {
    for (const scope of told) {
      for (const words of Object.values(catalogs)) {
        expect(words).toHaveProperty([scopeWords(scope) ?? "none"]);
      }
    }
    expect(catalogs.en["scope.openid"]).toBe("Confirm your identity");
  });

  it("are none for any other", async () => {
    await fc.assert(
      fc.property(fc.string(), (scope) => {
        fc.pre(!told.includes(scope));
        expect(scopeWords(scope)).toBeUndefined();
      }),
    );
    expect(scopeWords("toString")).toBeUndefined();
  });
});
