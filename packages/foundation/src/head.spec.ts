import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pageHead, studioHead } from "./head";

const tags = fc.array(
  fc.dictionary(fc.constantFrom("name", "content", "rel", "href"), fc.string()),
  { maxLength: 4 },
);
const page = fc.record({
  css: fc.webPath(),
  title: fc.string(),
  description: fc.string(),
  links: tags,
  meta: tags,
});

describe("the head of an app", () => {
  it("asks StyleX's development server for rules in development only", async () => {
    await fc.assert(
      fc.property(page, fc.boolean(), (given, isDevelopment) => {
        const { links, scripts } = studioHead(given, isDevelopment);
        const sheets = links.filter(
          ({ href }) => href === "/virtual:stylex.css",
        );
        expect(sheets).toHaveLength(isDevelopment ? 1 : 0);
        expect(scripts).toHaveLength(isDevelopment ? 1 : 0);
      }),
    );
  });

  it("ends with what the app adds, in its order", async () => {
    await fc.assert(
      fc.property(page, fc.boolean(), (given, isDevelopment) => {
        const { links, meta } = studioHead(given, isDevelopment);
        expect(links.slice(links.length - given.links.length)).toEqual(
          given.links,
        );
        expect(meta.slice(meta.length - given.meta.length)).toEqual(given.meta);
      }),
    );
  });
});

describe("the head of a page", () => {
  it("says the page first, and then the app", async () => {
    await fc.assert(
      fc.property(fc.string(), fc.string(), (title, app) => {
        const [tag] = pageHead(title, app).meta;
        expect(tag?.title.startsWith(title)).toBe(true);
        expect(tag?.title.endsWith(app)).toBe(true);
      }),
    );
  });
});
