import path from "node:path/posix";
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Spot from "../spot";
import { brokenLinks, pathOf, resolveLink } from "./links";

const word = fc
  .stringMatching(/^[a-z][a-z\d-]{0,9}$/)
  .filter((name) => name !== "index");
const file = fc
  .array(word, { minLength: 1, maxLength: 3 })
  .chain((words) =>
    fc.constantFrom(`${words.join("/")}.md`, `${words.join("/")}/index.md`),
  );
const part = fc.option(word, { nil: undefined });
const base = "/guide";

/** The link that someone writes in one file to lead to another. */
const written = (from: string, to: string, heading?: string) =>
  `${path.relative(path.dirname(from), to)}${heading ? `#${heading}` : ""}`;

describe("resolveLink", () => {
  it("leads to the page of the file that is linked to", async () => {
    await fc.assert(
      fc.property(file, file, part, (from, to, heading) => {
        const link = resolveLink(base, from, written(from, to, heading));
        expect(
          Spot.fromAddress(base, new URL(link, "https://app.test")),
        ).toEqual(
          Option.some({ path: pathOf(to), ...(heading && { part: heading }) }),
        );
      }),
    );
  });

  it("leaves an address in the app as it is", async () => {
    await fc.assert(
      fc.property(file, word, part, (from, module, heading) => {
        const link = `/modules/${module}${heading ? `#${heading}` : ""}`;
        expect(resolveLink(base, from, link)).toBe(link);
      }),
    );
  });

  it("leaves other sites and headings of the same page alone", async () => {
    await fc.assert(
      fc.property(file, word, fc.webUrl(), (from, heading, url) => {
        expect(resolveLink(base, from, `#${heading}`)).toBe(`#${heading}`);
        expect(resolveLink(base, from, url)).toBe(url);
      }),
    );
  });
});

describe("brokenLinks", () => {
  const guide = fc.record({
    paths: fc.uniqueArray(word, { minLength: 2, maxLength: 5 }),
    heading: word,
  });
  const linked = (paths: readonly string[], heading: string) =>
    new Map(
      paths.map((from) => [
        `${base}/${from}`,
        `<h2 id="${heading}"></h2><a href="#${heading}"></a>${paths
          .map((to) => `<a href="${base}/${to}#${heading}"></a>`)
          .join(
            "",
          )}<a href="/picture.webp"></a><a href="https://a.test/x"></a>`,
      ]),
    );

  it("finds none among pages that are there", async () => {
    await fc.assert(
      fc.property(guide, ({ paths, heading }) => {
        expect(brokenLinks([base], linked(paths, heading))).toEqual([]);
      }),
    );
  });

  it("finds every link to a page that is taken away", async () => {
    await fc.assert(
      fc.property(guide, ({ paths, heading }) => {
        const pages = linked(paths, heading);
        const [gone = "", ...others] = paths;
        pages.delete(`${base}/${gone}`);
        expect(brokenLinks([base], pages)).toHaveLength(others.length);
      }),
    );
  });

  it("finds every link to a heading that has another name", async () => {
    await fc.assert(
      fc.property(guide, ({ paths, heading }) => {
        const pages = linked(paths, heading);
        const [first = ""] = paths;
        pages.set(`${base}/${first}`, "<h2></h2>");
        expect(brokenLinks([base], pages)).toHaveLength(paths.length - 1);
      }),
    );
  });
});
