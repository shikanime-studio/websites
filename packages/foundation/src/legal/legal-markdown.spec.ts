import { legalPages } from "@shikanime-studio/design/legal";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { besideIt, pageOfFile } from "./legal-markdown";

const latin = fc.stringMatching(/^[a-z\d]{1,8}$/);

describe("a link in a text", () => {
  it("leads to the page of another file, at the same place in it", async () => {
    const page = fc.constantFrom(...legalPages);
    const place = fc.oneof(
      fc.constant(""),
      latin.map((name) => `#${name}`),
    );
    await fc.assert(
      fc.property(page, page, place, (from, to, hash) => {
        const here = `https://fade.shikanime.studio/legal/${from}`;
        const way = pageOfFile(`./${to}.md${hash}`, besideIt);
        expect(new URL(way, here).href).toBe(
          `https://fade.shikanime.studio/legal/${to}${hash}`,
        );
      }),
    );
  });

  it("stays as it is to anywhere else", async () => {
    await fc.assert(
      fc.property(fc.webUrl(), (url) => {
        expect(pageOfFile(url, besideIt)).toBe(url);
      }),
    );
  });
});
