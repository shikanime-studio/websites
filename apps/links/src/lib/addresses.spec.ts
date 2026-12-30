import { languages } from "@shikanime-studio/design/i18n/languages";
import { pathIn } from "@shikanime-studio/design/i18n/paths";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pageAt } from "./addresses";
import { handles, pageOf, profileOf } from "./profiles";

const language = fc.constantFrom(...languages.map(({ code }) => code));
const handle = fc.constantFrom(...handles);
const path = fc
  .array(
    fc.oneof(
      fc.webSegment(),
      fc.constantFrom(...handles, ...languages.map(({ code }) => code)),
    ),
    { maxLength: 4 },
  )
  .map((segments) => `/${segments.join("/")}`);

describe("the page at an address", () => {
  it("is someone's, in the language of the address", async () => {
    await fc.assert(
      fc.property(handle, language, fc.boolean(), (who, code, isShort) => {
        const address = pathIn(code, pageOf(who));
        expect(pageAt(isShort ? address.slice(0, -1) : address)).toEqual({
          handle: who,
          profile: profileOf(who),
          language: code,
        });
      }),
    );
  });

  it("is there under one address in each language, and no other", async () => {
    const known = new Set(
      handles.flatMap((who) =>
        languages.map(({ code }) => pathIn(code, pageOf(who))),
      ),
    );
    await fc.assert(
      fc.property(path, (address) => {
        expect(pageAt(address) !== undefined).toBe(
          known.has(address) || known.has(`${address}/`),
        );
      }),
    );
  });
});
