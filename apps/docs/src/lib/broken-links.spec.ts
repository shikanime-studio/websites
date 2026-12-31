import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { name } from "../testings/addresses";
import { brokenLinks } from "./broken-links";

const html = (part: string, links: string[]) =>
  `<h2 id="${part}"></h2>${links.map((link) => `<a href="${link}"></a>`).join("")}`;

/** Names of pages, each with one part. */
const site = fc.uniqueArray(fc.tuple(name, name), {
  selector: ([page]) => page,
  minLength: 1,
  maxLength: 6,
});

describe("broken links", () => {
  it("finds none when every page and part is there", async () => {
    await fc.assert(
      fc.property(site, (names) => {
        const links = names.flatMap(([page, part]) => [
          `/${page}/`,
          `/${page}/#${part}`,
          "https://example.com/",
          "/style.css",
        ]);
        const pages = new Map(
          names.map(([page, part]) => [
            `/${page}/`,
            html(part, [...links, `#${part}`]),
          ]),
        );
        expect(brokenLinks(pages)).toEqual([]);
      }),
    );
  });

  it("names each link to a page or a part that is not there", async () => {
    await fc.assert(
      fc.property(site, name, (names, missing) => {
        fc.pre(names.every((words) => !words.includes(missing)));
        const [[page, part] = ["", ""]] = names;
        const links = [`/${missing}/`, `/${page}/#${missing}`, `#${missing}`];
        const pages = new Map([[`/${page}/`, html(part, links)]]);
        expect(brokenLinks(pages)).toEqual(
          links.map((link) => `/${page}/ links to ${link}`),
        );
      }),
    );
  });
});
