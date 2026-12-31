import type { Language } from "./languages";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { asksOthers, saysAi } from "./reserved-words";

const asks: Readonly<Record<Language, readonly string[]>> = {
  en: ["Ask for files", "The browser asks you", "Who asked", "By asking"],
  fr: [
    ...["Demander des fichiers", "Demandez à Zoé", "Les fichiers demandés"],
    ...["Nous demandons un lien", "Vous demanderez", "Il demanda"],
  ],
  ja: ["主催者に頼む", "新しいリンクを頼んでください", "友達に頼もう"],
};

/** Words that only look alike, and a request, which anyone may make. */
const others: Readonly<Record<Language, readonly string[]>> = {
  en: ["A mask", "Your tasks", "Request files"],
  fr: ["Vos demandes", "Fermer la demande", "La demandeuse"],
  ja: ["ファイルを依頼する", "アルゴリズムに頼らず", "頼もしい友達"],
};

const saidIn = (said: Readonly<Record<Language, readonly string[]>>) =>
  fc.constantFrom<Language>("en", "fr", "ja").chain((language) =>
    fc.record({
      language: fc.constant(language),
      text: fc.constantFrom(...said[language]),
    }),
  );

const ofAssistant = fc.constantFrom(
  ...["assistant", "trouble.assistantWhy", "assistant.why"],
);
const ofOthers = fc.constantFrom(
  ...["home.ask", "ask.open", "request.open", "basket"],
);

describe('the word "ask"', () => {
  it("is for the assistant only, by the key of the message", async () => {
    await fc.assert(
      fc.property(saidIn(asks), ofAssistant, ofOthers, (said, own, other) => {
        expect(asksOthers({ ...said, key: own })).toBe(false);
        expect(asksOthers({ ...said, key: other })).toBe(true);
      }),
    );
  });

  it("may stand in any message that names the assistant", async () => {
    await fc.assert(
      fc.property(
        saidIn(asks),
        ofOthers,
        fc.constantFrom("assistant", "Assistant", "アシスタント"),
        ({ language, text }, key, name) => {
          const named = `${text} (${name})`;
          expect(asksOthers({ language, key, text: named })).toBe(false);
        },
      ),
    );
  });

  it("is not found in a request, nor in words that look alike", async () => {
    await fc.assert(
      fc.property(saidIn(others), ofOthers, (said, key) => {
        expect(asksOthers({ ...said, key })).toBe(false);
      }),
    );
  });
});

it("finds AI as a word, and not in others", async () => {
  await fc.assert(
    fc.property(
      fc.constantFrom("The AI model", "Un modèle d'IA", "AI モデル"),
      fc.constantFrom("J'ai fini", "RAID", "MAIN", "said", "HAIR"),
      (found, not) => {
        expect(saysAi(found)).toBe(true);
        expect(saysAi(not)).toBe(false);
      },
    ),
  );
});
