import { readFileSync } from "node:fs";
import { resolveThemeTokens } from "@astryxdesign/core/theme/tokens";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { palette } from "./palette";
import { studioTheme } from "./studio";

const sheet = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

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
  it("cuts panels square and eases keys by 2px", () => {
    const tokens = resolveThemeTokens(studioTheme, { mode: "light" });

    expect(tokens["--radius-container"]).toBe("0px");
    expect(tokens["--radius-page"]).toBe("0px");
    expect(tokens["--radius-element"]).toBe("2px");
  });

  it("is the only place for colours: the sheets write none of their own", () => {
    for (const path of [
      "../styles.css",
      "../parts.css",
      "../prose.css",
      "../reading.css",
    ])
      for (const [color] of Object.values(palette))
        expect(sheet(path).toLowerCase(), path).not.toContain(color);
  });

  it("keeps fields and the focus line visible (3:1)", async () => {
    await fc.assert(
      fc.property(
        mode,
        fc.constantFrom<Token>(
          "--color-border-emphasized",
          "--color-text-accent",
        ),
        fc.constantFrom<Token>(
          "--color-background-body",
          "--color-background-muted",
        ),
        (m, line, ground) => {
          const tokens = resolveThemeTokens(studioTheme, { mode: m });
          expect(
            contrast(hex(tokens, line), hex(tokens, ground)),
          ).toBeGreaterThanOrEqual(3);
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

  it("draws a line around every key that shows on every ground (3:1)", async () => {
    // What the apps load is the built theme.
    const line =
      /\.astryx-button\.secondary \{[^}]*border-color: var\((--[\w-]+)\)/.exec(
        sheet("./studio.css"),
      )?.[1];
    expect(line).toBe("--color-text-primary");
    await fc.assert(
      fc.property(
        mode,
        fc.constantFrom<Token>(
          "--color-background-body",
          "--color-background-card",
          "--color-background-popover",
          "--color-background-muted",
        ),
        (m, ground) => {
          const tokens = resolveThemeTokens(studioTheme, { mode: m });
          expect(
            contrast(hex(tokens, "--color-text-primary"), hex(tokens, ground)),
          ).toBeGreaterThanOrEqual(3);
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
