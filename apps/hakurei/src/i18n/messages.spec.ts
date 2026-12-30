import { readFileSync } from "node:fs";
import { catalogFaults } from "@shikanime-studio/design/i18n/faults";
import { expect, it } from "vitest";
import { messages } from "./messages";
import { isName } from "./names";

it("says the same in every language", () => {
  expect(catalogFaults(messages)).toEqual([]);
});

const said = Object.values(messages).flatMap((words) => Object.entries(words));

/** The characters that scripts/cut-fonts.sh left in a typeface. */
const cut = (typeface: string) =>
  new Set(
    readFileSync(
      new URL(`../assets/fonts/${typeface}.txt`, import.meta.url),
      "utf8",
    ),
  );

// When one of these fails, run scripts/cut-fonts.sh.
it.each([
  ["print", said],
  ["brush", said.filter(([key]) => isName(key))],
] as const)("has every character that it needs in %s", (typeface, entries) => {
  const has = cut(typeface);
  const needed = entries.flatMap(([, text]) => Array.from(text));
  expect(needed.filter((character) => !has.has(character))).toEqual([]);
});
