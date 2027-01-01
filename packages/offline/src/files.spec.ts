import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { addressOf } from "./files";

const word = fc.stringMatching(/^[a-z][a-z0-9]{0,7}$/);
const folder = fc.array(word, { maxLength: 3 });
const largestPicture = 200_000;
const small = fc.nat(largestPicture);
const any = fc.nat();

describe("the files that an app needs without a connection", () => {
  it("are its code, whatever it weighs", async () => {
    const ending = fc.constantFrom("js", "css", "woff2", "wasm", "svg");
    await fc.assert(
      fc.property(folder, word, ending, any, (folders, name, end, size) => {
        const path = [...folders, `${name}.${end}`].join("/");
        fc.pre(path !== "sw.js");
        expect(addressOf({ path, size }, { largestPicture })).toBe(`/${path}`);
      }),
    );
  });

  it("have what is only named like the worker, in a folder", async () => {
    const inFolder = fc.array(word, { minLength: 1, maxLength: 3 });
    await fc.assert(
      fc.property(inFolder, any, (folders, size) => {
        const path = [...folders, "sw.js"].join("/");
        expect(addressOf({ path, size }, { largestPicture })).toBe(`/${path}`);
      }),
    );
  });

  it("have a page under the address of its folder", async () => {
    await fc.assert(
      fc.property(folder, any, (folders, size) => {
        const path = [...folders, "index.html"].join("/");
        const address = folders.map((name) => `${name}/`).join("");
        expect(addressOf({ path, size }, { largestPicture })).toBe(
          `/${address}`,
        );
      }),
    );
  });

  it("leave out large pictures, and keep the others", async () => {
    const ending = fc.constantFrom("png", "jpg", "jpeg", "webp", "avif");
    await fc.assert(
      fc.property(word, ending, fc.oneof(small, any), (name, end, size) => {
        const path = `${name}.${end}`;
        expect(addressOf({ path, size }, { largestPicture })).toBe(
          size <= largestPicture ? `/${path}` : undefined,
        );
      }),
    );
  });

  it("leave out the slices of a large typeface", async () => {
    await fc.assert(
      fc.property(word, fc.nat(200), any, (name, slice, size) => {
        const path = `assets/${name}-${String(slice)}-400-normal-Bx_1.woff2`;
        expect(addressOf({ path, size }, { largestPicture })).toBeUndefined();
      }),
    );
  });

  it("leave out what is not for a page", async () => {
    const other = fc.oneof(
      fc.constantFrom(
        "404.html",
        "sw.js",
        "share.png",
        "_headers",
        "robots.txt",
      ),
      word.map((name) => `.${name}`),
      word.map((name) => `.well-known/${name}.html`),
      word.map((name) => `${name}.map`),
    );
    await fc.assert(
      fc.property(other, any, (path, size) => {
        expect(addressOf({ path, size }, { largestPicture })).toBeUndefined();
      }),
    );
  });
});
