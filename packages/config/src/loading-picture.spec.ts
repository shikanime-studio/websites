import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { loadingPicture } from "./loading-picture";

const linter = new Linter();
const isRefused = (code: string) =>
  linter.verify(`(${code})`, {
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { studio: { rules: { "loading-picture": loadingPicture } } },
    rules: { "studio/loading-picture": "error" },
  }).length > 0;

const address = fc.constantFrom(
  'src="/a.webp"',
  "src={url}",
  'src={image ?? ""}',
  "{...picture}",
);
const others = fc
  .uniqueArray(fc.constantFrom('alt=""', "name={name}", 'size="sm"', "hidden"))
  .map((props) => props.join(" "));
const waiting = fc.constantFrom("StudioPicture", "StudioAvatar", "Thumbnail");

describe("the lint rule for pictures that load", () => {
  it("refuses one that leaves its place empty", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("img", "Avatar"),
        others,
        address,
        (element, props, src) => {
          expect(isRefused(`<${element} ${props} ${src} />`)).toBe(true);
        },
      ),
    );
  });

  it("takes one that waits with a ring, or that loads nothing", async () => {
    await fc.assert(
      fc.property(waiting, others, address, (element, props, src) => {
        expect(isRefused(`<${element} ${props} ${src} />`)).toBe(false);
        expect(isRefused(`<Avatar ${props} />`)).toBe(false);
      }),
    );
  });
});
