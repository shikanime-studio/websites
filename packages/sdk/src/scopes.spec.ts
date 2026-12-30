import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  accessApps,
  accessProviderOf,
  accessScopes,
  isAccess,
  isOwnAccess,
  ownAccessApps,
  ownScopes,
  signInScopes,
  studioScopes,
} from "./scopes";

const names: readonly string[] = Object.keys(accessScopes);
const accesses = names.filter(isAccess);

describe("what an app can do in another one", () => {
  it("has a name of its own each time, which says the app", () => {
    for (const access of accesses) {
      const app = accessApps[access];
      expect(accessScopes[access].startsWith(`${app}.`)).toBe(true);
      expect(accessProviderOf(access)).not.toBe("accounts");
    }
    expect(new Set(studioScopes).size).toBe(studioScopes.length);
    expect(studioScopes).toHaveLength(signInScopes.length + accesses.length);
  });

  it("is asked of nobody when an app does it in its own name", () => {
    const own = Object.keys(ownScopes).filter(isOwnAccess);
    expect(own).toHaveLength(Object.keys(ownScopes).length);
    for (const access of own) {
      expect(ownScopes[access].startsWith(`${ownAccessApps[access]}.`)).toBe(
        true,
      );
      expect(studioScopes).not.toContain(ownScopes[access]);
    }
  });

  it("is known by these names only", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(fc.string(), fc.constantFrom("toString", "__proto__")),
        (name) => {
          expect(isAccess(name)).toBe(names.includes(name));
        },
      ),
    );
  });
});
