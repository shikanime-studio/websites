import type { DefinedTheme } from "@astryxdesign/core/theme";
import {
  dataTokenDefaults,
  generateOnMediaCSS,
  generateThemeRulesSplit,
} from "@astryxdesign/core/theme";

/**
 * Writes a theme out ahead of time, so that no page has to work it out when it
 * opens. Astryx makes the rules; this puts them in the layers it reads them
 * from.
 */

const notice = `/*
 * Built from \`studio.ts\` by \`pnpm build:theme\`. Do not edit it.
 */
`;

const layer = (name: string, ...parts: string[]) =>
  `@layer ${name} {\n${parts.join("")}\n}`;

const scoped = (theme: DefinedTheme, rules: readonly string[]) =>
  `@scope ([data-astryx-theme="${theme.name}"]) to ([data-astryx-theme]) {\n${rules.join("\n\n")}\n}`;

/** Which half of each \`light-dark()\` shows: the system's, or the chosen one. */
const colorScheme = `  :root { color-scheme: light dark; }
  html[data-theme="light"] { color-scheme: light; }
  html[data-theme="dark"] { color-scheme: dark; }

`;

/** The style sheet of a theme. */
export function themeSheet(theme: DefinedTheme): string {
  const { prose, component } = generateThemeRulesSplit(theme);
  const onMedia = generateOnMediaCSS(theme);
  const pairs = component.some((rule) => rule.includes("light-dark("));
  const defaults = Object.entries(dataTokenDefaults)
    .map(([token, value]) => `  ${token}: ${value};`)
    .join("\n");
  const layers = [
    prose.length > 0 ? layer("reset", scoped(theme, prose)) : "",
    layer("astryx-base", `:root {\n${defaults}\n}`),
    layer("astryx-theme", pairs ? colorScheme : "", scoped(theme, component)),
    onMedia ? layer("astryx-theme", onMedia) : "",
  ].filter(Boolean);
  return `${notice}\n${layers.join("\n\n")}\n`;
}

const isPair = (value: unknown): value is [string, string] =>
  Array.isArray(value) && value.length === 2;

/** Pairs as the style sheet has them, the rest as it is. */
const written = (value: object) =>
  JSON.stringify(
    value,
    (_, held: unknown) =>
      isPair(held) ? `light-dark(${held.join(", ")})` : held,
    2,
  ).replaceAll("\n", "\n  ");

/** The module of a theme whose icons are the neutral ones. */
export function themeModule(theme: DefinedTheme): string {
  const { name, tokens, components, __onDark, __onLight } = theme;
  const fields = Object.entries({ tokens, components, __onDark, __onLight })
    .filter(([, value]) => value && Object.keys(value).length > 0)
    .map(([field, value]) => `  ${field}: ${written(value ?? {})},\n`);
  return `${notice}
import { neutralIconRegistry } from "@astryxdesign/theme-neutral/built";

/** Load \`${name}.css\` with it. */
export const ${name}Theme = {
  name: '${name}',
  __built: true,
${fields.join("")}  icons: neutralIconRegistry,
};

export { neutralIconRegistry };
`;
}
