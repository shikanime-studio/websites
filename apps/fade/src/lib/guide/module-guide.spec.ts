import { languages } from "@shikanime-studio/design/i18n";
import { listedPlugins } from "@shikanime-studio/effects/listed";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { listModules } from "../plugins/modules";
import { toldOf } from "./module-guide";

const text = fc
  .array(fc.string({ maxLength: 20, unit: "grapheme" }), { maxLength: 4 })
  .map((lines) => lines.join("\n"));
const language = fc.constantFrom(...languages.map(({ code }) => code));

/** A module with a panel, whose author wrote a guide. */
const live = (guide: string) =>
  listModules({
    live: [
      {
        source: "",
        declaration: { id: "mine", label: "Mine", needs: [], guide },
      },
    ],
    market: [],
  })[0]!;

describe("toldOf", () => {
  it("says all that its author wrote, once, but for what its page says", async () => {
    await fc.assert(
      fc.property(text, text, language, (about, guide, language) => {
        const module = live(guide);
        const told = toldOf({ module, about, effect: null, language });
        const linesOf = (text: string) =>
          text
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean);
        const said = linesOf(about);
        expect(new Set(told)).toEqual(
          new Set(linesOf(guide).filter((line) => !said.includes(line))),
        );
        expect(new Set(told).size).toBe(told.length);
      }),
    );
  });

  it("has the guide of the marketplace in the language of the page", () => {
    const modules = listModules({ market: listedPlugins });
    for (const module of modules) {
      if (module._tag !== "new") continue;
      const { guide } = module.listed;
      for (const { code } of languages) {
        const told = toldOf({
          ...{ module, about: undefined, effect: null },
          language: code,
        });
        expect(told.join("\n")).toBe(guide?.[code]);
      }
    }
  });
});
