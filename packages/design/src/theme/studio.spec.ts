import { readFileSync } from "node:fs";
import { resolveThemeTokens } from "@astryxdesign/core/theme/tokens";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { studioTheme } from "./studio";

const site = readFileSync(
  new URL("../../../../apps/www/src/assets/global.css", import.meta.url),
  "utf8",
);

/** A colour of the site's own daisyUI theme. */
function siteColor(name: string): string | undefined {
  return new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(site)?.[1];
}

const styles = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

const mode = fc.constantFrom("light" as const, "dark" as const);

type Tokens = ReturnType<typeof resolveThemeTokens>;
type Token = keyof Tokens & string;

/** How bright a colour is, as WCAG 2 measures it. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => x - y,
  );
  return (high + 0.05) / (low + 0.05);
}

function hex(tokens: Tokens, token: Token): string {
  const value = tokens[token];
  expect(value, token).toMatch(/^#[0-9a-f]{6}$/i);
  return value;
}

describe("studio theme", () => {
  it("takes its ground, its orange and its font from the site", () => {
    const light = resolveThemeTokens(studioTheme, { mode: "light" });

    expect(light["--color-background-body"]).toBe(siteColor("base-100"));
    expect(light["--color-accent"]).toBe(siteColor("primary"));
    const font = /"[^"]+"/.exec(site.slice(site.indexOf("--font-sans")))?.[0];
    expect(light["--font-family-body"].startsWith(font ?? "?")).toBe(true);
    expect(light["--font-family-heading"].startsWith(font ?? "?")).toBe(true);
  });

  it("takes its second and third colours from the site", () => {
    expect(styles).toContain(`--studio-sky: ${siteColor("secondary")};`);
    expect(styles).toContain(`--studio-sun: ${siteColor("accent")};`);
  });

  it("has square corners, but for what is round by nature", async () => {
    await fc.assert(
      fc.property(
        mode,
        fc.constantFrom<Token>(
          "--radius-inner",
          "--radius-element",
          "--radius-container",
          "--radius-page",
          "--radius-chat",
        ),
        (m, radius) => {
          expect(resolveThemeTokens(studioTheme, { mode: m })[radius]).toBe(
            "0px",
          );
        },
      ),
    );
  });

  it("keeps every text readable on every ground (WCAG AA)", async () => {
    await fc.assert(
      fc.property(
        mode,
        fc.constantFrom<Token>(
          "--color-text-primary",
          "--color-text-secondary",
          "--color-text-accent",
        ),
        fc.constantFrom<Token>(
          "--color-background-body",
          "--color-background-surface",
          "--color-background-card",
          "--color-background-popover",
          "--color-background-muted",
        ),
        (m, text, ground) => {
          const tokens = resolveThemeTokens(studioTheme, { mode: m });
          expect(
            contrast(hex(tokens, text), hex(tokens, ground)),
          ).toBeGreaterThanOrEqual(4.5);
        },
      ),
    );
  });

  it("keeps the text of an orange button readable", async () => {
    await fc.assert(
      fc.property(mode, (m) => {
        const tokens = resolveThemeTokens(studioTheme, { mode: m });
        expect(
          contrast(
            hex(tokens, "--color-on-accent"),
            hex(tokens, "--color-accent"),
          ),
        ).toBeGreaterThanOrEqual(4.5);
      }),
    );
  });
});
