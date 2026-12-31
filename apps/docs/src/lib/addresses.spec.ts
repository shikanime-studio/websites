import { posix } from "node:path";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { id, name } from "../testings/addresses";
import { addressOf, libraryId, pathOf, resolveLink } from "./addresses";

describe("addresses", () => {
  it("gives two pages two addresses", async () => {
    await fc.assert(
      fc.property(id, id, (a, b) => {
        fc.pre(pathOf(a) !== pathOf(b));
        expect(addressOf(pathOf(a))).not.toBe(addressOf(pathOf(b)));
      }),
    );
  });

  it("ends every address with a slash, as Cloudflare serves it", async () => {
    await fc.assert(
      fc.property(id, (page) => {
        expect(addressOf(pathOf(page))).toMatch(/^\/(?:.+\/)?$/);
      }),
    );
  });
});

/** The file of a page, by its path in the repository. */
const fileOf = (page: string) => `/apps/docs/docs/${page}.md`;
const readmeOf = (library: string) => `/packages/${library}/README.md`;
const linkTo = (from: string, to: string) =>
  posix.relative(posix.dirname(from), to);

describe("links between pages", () => {
  it("lead to a file from any other, with or without its ending", async () => {
    await fc.assert(
      fc.property(id, id, fc.constantFrom("", ".md"), (from, to, end) => {
        const link = `${linkTo(from, to)}${end}`;
        expect(resolveLink(fileOf(from), link)).toBe(addressOf(pathOf(to)));
      }),
    );
  });

  it("keep the part of the page that they lead to", async () => {
    await fc.assert(
      fc.property(id, name, name, (from, page, part) => {
        expect(resolveLink(fileOf(from), `./${page}#${part}`)).toBe(
          `${resolveLink(fileOf(from), `./${page}`)}#${part}`,
        );
      }),
    );
  });

  it("leave addresses, parts of the same page and other sites alone", async () => {
    const other = fc.oneof(
      fc.webUrl(),
      name.map((part) => `#${part}`),
      name.map((part) => `/${part}/`),
      fc.emailAddress().map((address) => `mailto:${address}`),
    );
    await fc.assert(
      fc.property(id, other, (from, link) => {
        expect(resolveLink(fileOf(from), link)).toBe(link);
      }),
    );
  });

  it("lead to the page of a package, from the docs and from other packages", async () => {
    const from = fc.oneof(id.map(fileOf), name.map(readmeOf));
    await fc.assert(
      fc.property(from, name, fc.boolean(), (file, library, isFolder) => {
        const readme = readmeOf(library);
        fc.pre(file !== readme);
        const to = isFolder ? posix.dirname(readme) : readme;
        expect(resolveLink(file, linkTo(file, to))).toBe(
          addressOf(libraryId(library)),
        );
      }),
    );
  });

  it("lead from a package to the docs, and to GitHub for the rest", async () => {
    await fc.assert(
      fc.property(name, id, name, (library, page, file) => {
        const from = readmeOf(library);
        expect(resolveLink(from, linkTo(from, fileOf(page)))).toBe(
          addressOf(pathOf(page)),
        );
        expect(resolveLink(from, `src/${file}.ts`)).toBe(
          `https://github.com/shikanime-studio/websites/tree/main/packages/${library}/src/${file}.ts`,
        );
      }),
    );
  });
});
