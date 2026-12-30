// @vitest-environment jsdom
import { canonicalAddress } from "@shikanime-studio/design/search/page-tags";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sitemap } from "./sitemap";

const SITE = "https://example.com";
const pages = fc.array(
  fc.record(
    {
      path: fc
        .array(fc.oneof(fc.string(), fc.constantFrom("&", "<", "'", '"')))
        .map((parts) => `/a${parts.join("")}`),
      updatedAt: fc.date({
        min: new Date("2000-01-01"),
        max: new Date("2100-01-01"),
        noInvalidDate: true,
      }),
    },
    { requiredKeys: ["path"] },
  ),
  { maxLength: 8 },
);

describe("a sitemap", () => {
  it("is read back with every page, in order, whatever their names", async () => {
    await fc.assert(
      fc.property(pages, (given) => {
        const read = new DOMParser().parseFromString(
          sitemap(SITE, given),
          "application/xml",
        );
        const texts = (tag: string) =>
          Array.from(
            read.getElementsByTagName(tag),
            (found) => found.textContent,
          );
        expect(texts("parsererror")).toEqual([]);
        expect(texts("loc")).toEqual(
          given.map(({ path }) => canonicalAddress(SITE, path)),
        );
        expect(texts("lastmod")).toEqual(
          given.flatMap(({ updatedAt }) =>
            updatedAt ? [updatedAt.toISOString()] : [],
          ),
        );
      }),
    );
  });
});
