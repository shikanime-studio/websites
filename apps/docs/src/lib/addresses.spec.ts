import { posix } from "node:path";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { addressOf, pathOf, resolveLink } from "./addresses";
import { id, name } from "./addresses-fixture";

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

describe("links between pages", () => {
  // The first page is at `/`, so links in it start from there.
  const elsewhere = id.filter((page) => !page.startsWith("platform/"));

  it("lead to a file from any other, with or without its ending", async () => {
    await fc.assert(
      fc.property(
        elsewhere,
        id,
        fc.constantFrom("", ".md"),
        (from, to, end) => {
          const link = `${posix.relative(posix.dirname(from), to)}${end}`;
          expect(resolveLink(from, link)).toBe(addressOf(pathOf(to)));
        },
      ),
    );
  });

  it("keep the part of the page that they lead to", async () => {
    await fc.assert(
      fc.property(elsewhere, name, name, (from, page, part) => {
        expect(resolveLink(from, `./${page}#${part}`)).toBe(
          `${resolveLink(from, `./${page}`)}#${part}`,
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
        expect(resolveLink(from, link)).toBe(link);
      }),
    );
  });
});
