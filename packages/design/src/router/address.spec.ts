import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pageOf } from "./address";

const word = fc.stringMatching(/^[a-z0-9-]{1,8}$/);
const path = fc
  .array(word, { maxLength: 4 })
  .map((words) => `/${words.join("/")}`)
  .filter((text) => !/^\/(?:api|rpc)(?:\/|$)/.test(text));
const search = fc
  .array(fc.tuple(word, word), { maxLength: 3 })
  .map((pairs) => (pairs.length > 0 ? `?${new URLSearchParams(pairs)}` : ""));
const hash = fc.option(word, { nil: "" });

describe("the page a link leads to", async () => {
  it("is every part of the address, and nothing else", async () => {
    await fc.assert(
      fc.property(path, search, hash, (pathname, query, section) => {
        const href = `${pathname}${query}${section ? `#${section}` : ""}`;
        expect(pageOf(href)).toEqual({
          pathname,
          search: query,
          hash: section,
        });
      }),
    );
  });

  it("is none for what the server answers itself", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("/api", "/rpc"),
        fc.oneof(fc.constant(""), path),
        search,
        (root, rest, query) => {
          expect(pageOf(`${root}${rest}${query}`)).toBeNull();
        },
      ),
    );
  });

  it("is none for another site, whatever way it is written", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("https://", "http://", "//", "/\\", "mailto:", "blob:"),
        word,
        path,
        (start, host, rest) => {
          expect(pageOf(`${start}${host}${rest}`)).toBeNull();
        },
      ),
    );
  });

  it("is never one that the browser would open on another site", async () => {
    const home = "https://app.example";
    await fc.assert(
      fc.property(
        fc.string({
          unit: fc.constantFrom("/", "\\", "a", ":", "?", "#", "."),
        }),
        (href) => {
          if (pageOf(href)) expect(new URL(href, home).origin).toBe(home);
        },
      ),
    );
  });

  it("is none for a section of the page that is open", async () => {
    await fc.assert(
      fc.property(word, (section) => {
        expect(pageOf(`#${section}`)).toBeNull();
      }),
    );
  });
});
