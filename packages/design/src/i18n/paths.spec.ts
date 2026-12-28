import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { defaultLanguage, languages } from "./languages";
import { languageOfPath, languagePages, pathIn } from "./paths";

const language = fc.constantFrom(...languages.map(({ code }) => code));
const page = fc
  .array(fc.stringMatching(/^[a-z.]{3,8}$/), { maxLength: 3 })
  .map((parts) => (parts.length === 0 ? "/" : `/${parts.join("/")}/`));

describe("paths", () => {
  it("keeps the address of the default language as it is", async () => {
    await fc.assert(
      fc.property(page, (path) => {
        expect(pathIn(defaultLanguage, path)).toBe(path);
        expect(languageOfPath(path)).toBeUndefined();
      }),
    );
  });

  it("says the language in the address of the others", async () => {
    await fc.assert(
      fc.property(language, page, (code, path) => {
        expect(languageOfPath(pathIn(code, path)) ?? defaultLanguage).toBe(
          code,
        );
      }),
    );
  });

  it("leads to the same page whatever language one comes from", async () => {
    await fc.assert(
      fc.property(language, language, page, (from, to, path) => {
        expect(pathIn(to, pathIn(from, path))).toBe(pathIn(to, path));
      }),
    );
  });

  it("makes one page for each language, at the address it is linked by", () => {
    const made = languagePages().map(({ params }) =>
      params.language === undefined ? "/" : `/${params.language}/`,
    );
    expect(made).toEqual(languages.map(({ code }) => pathIn(code, "/")));
  });
});
