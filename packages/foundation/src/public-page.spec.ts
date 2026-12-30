import {
  hiddenPage,
  pageTags,
} from "@shikanime-studio/design/search/page-tags";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hiddenPages, publicPage } from "./public-page";

const page = fc.record({
  language: fc.constantFrom("en", "fr", "ja"),
  site: fc.constant("https://example.com"),
  path: fc.webPath().map((path) => `/${path.replace(/^\/+/, "")}`),
  name: fc.string(),
  title: fc.string(),
  description: fc.string(),
});

describe("the head of a public page", () => {
  it("takes the place of what hides every page", async () => {
    await fc.assert(
      fc.property(page, (given) => {
        const robots = publicPage(given).meta.filter(
          (tag) => "name" in tag && tag.name === hiddenPage.name,
        );
        expect(robots).toHaveLength(1);
        expect(robots).not.toContainEqual(hiddenPage);
      }),
    );
  });

  it("names one address, the one that shared links show", async () => {
    await fc.assert(
      fc.property(page, (given) => {
        const { links } = publicPage(given);
        expect(links).toHaveLength(1);
        expect(pageTags(given)).toContainEqual({
          property: "og:url",
          content: links[0]?.href,
        });
      }),
    );
  });

  it("replaces all that the root of its app said, and no address was there", async () => {
    await fc.assert(
      fc.property(page, page, (root, given) => {
        const keys = (tags: readonly object[]) =>
          tags.flatMap((tag) =>
            "name" in tag
              ? [tag.name]
              : "property" in tag
                ? [tag.property]
                : [],
          );
        const before = keys(hiddenPages(root));
        expect(keys(publicPage(given).meta)).toEqual(
          expect.arrayContaining(before),
        );
        expect(before).not.toContain("og:url");
      }),
    );
  });
});
