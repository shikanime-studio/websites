import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { assistantApps, assistantNamed, assistantScopes } from "./assistants";
import { accessScopes, ownScopes, studioScopes } from "./scopes";

const pages = [
  "https://claude.ai/oauth/",
  "https://chatgpt.com/oauth/",
  "https://vscode.dev/oauth/",
  "https://zed.dev/oauth/",
];
const word = fc.stringMatching(/^[a-z]{1,12}$/);

describe("an assistant", () => {
  it("has a name when its page is on the site of its maker", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...pages), word, (page, name) => {
        expect(assistantNamed(`${page}${name}`)).toBeTruthy();
      }),
    );
  });

  it("is not known by a page anywhere else", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...pages),
        word,
        fc.constantFrom<(page: string, other: string) => string>(
          (page, other) => page.replace("https://", `https://${other}.`),
          (page, other) => page.replace("/oauth/", `.${other}.test/oauth/`),
          (page, other) => page.replace("/oauth/", `/${other}/`),
          (page, other) => page.replace("https://", `https://${other}@`),
          (page, other) => page.replace("https:", "http:") + other,
          (page, other) => `${page}../${other}`,
          (page, other) => `https://${other}.test/?${page}`,
          (_, other) => other,
        ),
        (page, other, moved) => {
          expect(assistantNamed(moved(page, other))).toBeUndefined();
        },
      ),
    );
  });
});

describe("what an assistant is allowed", () => {
  it("is for one app, and is no other permission", () => {
    const others = [...studioScopes, ...Object.values(ownScopes)];
    expect(others).toEqual(expect.arrayContaining(Object.values(accessScopes)));
    const all = Object.values(assistantScopes);
    expect(new Set(all).size).toBe(all.length);
    for (const app of assistantApps) {
      expect(assistantScopes[app].startsWith(`${app}.`)).toBe(true);
      expect(others).not.toContain(assistantScopes[app]);
    }
  });
});
