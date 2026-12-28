import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  accessProviderOf,
  accessScopes,
  isUsableApp,
  signInScopes,
  studioScopes,
} from "./scopes";

const names: readonly string[] = Object.keys(accessScopes);
const apps = names.filter(isUsableApp);

describe("what an app can do in another one", () => {
  it("has a name of its own for each app, which says the app", () => {
    for (const app of apps) {
      expect(accessScopes[app].startsWith(`${app}.`)).toBe(true);
      expect(accessProviderOf(app)).not.toBe("accounts");
    }
    expect(new Set(studioScopes).size).toBe(studioScopes.length);
    expect(studioScopes).toHaveLength(signInScopes.length + apps.length);
  });

  it("is known for these apps only", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(fc.string(), fc.constantFrom("toString", "__proto__")),
        (name) => {
          expect(isUsableApp(name)).toBe(names.includes(name));
        },
      ),
    );
  });
});
