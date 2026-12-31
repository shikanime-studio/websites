import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { leavingMarker } from "./leaving-marker";

const linter = new Linter();
const isRefused = (code: string) =>
  linter.verify(`(${code})`, {
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { studio: { rules: { "leaving-marker": leavingMarker } } },
    rules: { "studio/leaving-marker": "error" },
  }).length > 0;

const path = fc.stringMatching(/^[a-z0-9/]{0,20}$/);
const leaving = fc.oneof(
  fc.webUrl().map((url) => `href=${JSON.stringify(encodeURI(url))}`),
  path.map((rest) => `href={\`https://a.test/\${id}/${rest}\`}`),
  path.map((rest) => `href={\`\${FADE_SITE}/${rest}\`}`),
  fc.constantFrom(
    "href={FADE_SITE}",
    'href={url} target="_blank"',
    "href={url} isExternalLink",
  ),
);
const staying = fc.oneof(
  path.map((rest) => `href="/${rest}"`),
  path.map((rest) => `href={\`/${rest}/\${id}\`}`),
  path.map((rest) => `href={\`\${base}/${rest}\`}`),
  fc.constantFrom('href="#part"', "href={url}", 'href="mailto:a@b.test"', ""),
);
const plain = fc.constantFrom("a", "Button", "Link", "RouterLink");

describe("the lint rule for links that leave the app", () => {
  it("refuses one without a marker, however its address is written", async () => {
    await fc.assert(
      fc.property(plain, leaving, (element, props) => {
        expect(isRefused(`<${element} ${props}>words</${element}>`)).toBe(true);
      }),
    );
  });

  it("takes one that marks itself, or has the marker anywhere in it", async () => {
    await fc.assert(
      fc.property(plain, leaving, (element, props) => {
        expect(isRefused(`<StudioLeavingButton ${props} />`)).toBe(false);
        expect(isRefused(`<StudioLeavingLink ${props} />`)).toBe(false);
        expect(
          isRefused(
            `<${element} ${props}><b>words <StudioLeaving to={url} /></b></${element}>`,
          ),
        ).toBe(false);
      }),
    );
  });

  it("leaves alone what stays in the app", async () => {
    await fc.assert(
      fc.property(plain, staying, (element, props) => {
        expect(isRefused(`<${element} ${props}>words</${element}>`)).toBe(
          false,
        );
      }),
    );
  });
});
