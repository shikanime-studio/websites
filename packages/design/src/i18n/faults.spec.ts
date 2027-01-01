import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogFaults } from "./faults";

// Without the letters of "ask", which is a fault of its own.
const word = fc.stringMatching(/^[a-j]{1,8}$/);
const words = fc.dictionary(
  word,
  fc
    .tuple(word, fc.array(word, { maxLength: 3 }))
    .map(([text, blanks]) =>
      [text, ...blanks.map((name) => `{${name}}`)].join(" "),
    ),
  { minKeys: 1, noNullPrototype: true },
);

describe("the faults of an app's words", () => {
  it("are none when every language says the same", async () => {
    await fc.assert(
      fc.property(words, (en) => {
        expect(catalogFaults({ en, fr: en, ja: en })).toEqual([]);
      }),
    );
  });

  it("name a message that is missing, empty, or in one language only", async () => {
    await fc.assert(
      fc.property(words, (en) => {
        const [key = ""] = Object.keys(en);
        const { [key]: _, ...rest } = en;
        expect(catalogFaults({ en, fr: rest, ja: en })).toEqual([
          `fr ${key}: missing`,
        ]);
        expect(
          catalogFaults({ en, fr: en, ja: { ...en, [key]: " " } }),
        ).toEqual([`ja ${key}: empty`]);
        expect(catalogFaults({ en: rest, fr: rest, ja: en })).toEqual([
          `ja ${key}: not in English`,
        ]);
      }),
    );
  });

  it("name a blank that was lost, also one that is formatted", () => {
    const en = { files: "{count, plural, one {# file} other {# files}}" };
    expect(
      catalogFaults({
        en,
        fr: { files: "{count, plural, one {# fichier} other {# fichiers}}" },
        ja: { files: "ファイル" },
      }),
    ).toEqual(["ja files: has {}, not {count}"]);
  });

  it("name a French mark that could start a line", async () => {
    await fc.assert(
      fc.property(word, fc.constantFrom(...":;?!»"), (text, mark) => {
        const en = { said: text };
        const fr = (space: string) => ({ said: `${text}${space}${mark}` });
        expect(catalogFaults({ en, fr: fr(" "), ja: en })).toEqual([
          "fr said: needs a no-break space at its marks",
        ]);
        expect(catalogFaults({ en, fr: fr("\u00A0"), ja: en })).toEqual([]);
      }),
    );
  });

  it("name an apostrophe that would hide a blank", () => {
    const en = { of: "The photos of {name}" };
    expect(
      catalogFaults({
        en,
        fr: { of: "Les photos d'{name}" },
        ja: { of: "{name}の写真" },
      }),
    ).toEqual(["fr of: '{ hides a blank"]);
  });

  it("name what asks others, also under a key such as Support's", () => {
    const catalogs = {
      en: { "home.ask": "Ask us for help" },
      fr: { "home.ask": "Demandez-nous de l'aide" },
      ja: { "home.ask": "私たちに頼んでください" },
    };
    expect(catalogFaults(catalogs)).toEqual(
      ["en", "fr", "ja"].map(
        (language) =>
          `${language} home.ask: says "ask", which is for the assistant`,
      ),
    );
    expect(catalogFaults(catalogs, { ofAssistant: /^home\.ask$/ })).toEqual([]);
  });

  it("name what says AI, unless it is of AI itself", async () => {
    await fc.assert(
      fc.property(word, (key) => {
        const catalogs = {
          en: { [key]: "The AI model" },
          fr: { [key]: "Le modèle d'IA" },
          ja: { [key]: "AI モデル" },
        };
        expect(catalogFaults(catalogs)).toEqual(
          ["en", "fr", "ja"].map(
            (language) => `${language} ${key}: says "AI", not "assistant"`,
          ),
        );
        expect(catalogFaults(catalogs, { ofAi: [key] })).toEqual([]);
      }),
    );
  });
});
