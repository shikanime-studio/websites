import type { Choice } from "./watermark";
import {
  AcrossSchema,
  DownSchema,
  InkSchema,
  LettersSchema,
} from "@shikanime-studio/images";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ChoiceSchema,
  KindSchema,
  shownOf,
  UsualChoice,
  usualText,
} from "./watermark";

const share = fc.double({ min: 0, max: 1, noNaN: true });
const choice: fc.Arbitrary<Choice> = fc.record(
  {
    kind: fc.constantFrom(...KindSchema.literals),
    text: fc.oneof(fc.string(), fc.constantFrom("", " ", "\t ")),
    letters: fc.constantFrom(...LettersSchema.literals),
    ink: fc.constantFrom(...InkSchema.literals),
    picture: fc.stringMatching(/^[0-9a-f]{32}$/),
    anchor: fc.record({
      across: fc.constantFrom(...AcrossSchema.literals),
      down: fc.constantFrom(...DownSchema.literals),
    }),
    ...{ size: share, margin: share, opacity: share },
  },
  {
    requiredKeys: [
      ...(["kind", "text", "letters", "ink"] as const),
      ...(["anchor", "size", "margin", "opacity"] as const),
    ],
  },
);

describe("shownOf", () => {
  it("is what was chosen, and nothing where there is nothing to see", async () => {
    await fc.assert(
      fc.property(choice, (one) => {
        const shown = shownOf(one);
        const { kind, text, picture } = one;
        const hasText = kind === "text" && text.trim() !== "";
        const hasLogo = kind === "picture" && picture !== undefined;
        expect(shown !== null).toBe(hasText || hasLogo);
        if (shown?._tag === "text") expect(shown.text).toBe(text.trim());
        if (shown?._tag === "picture") expect(shown.id).toBe(picture);
      }),
    );
  });

  it("doesn't change with the place, so that the logo is read once", async () => {
    await fc.assert(
      fc.property(choice, choice, (one, { anchor, size, margin, opacity }) => {
        const moved = { ...one, anchor, size, margin, opacity };
        expect(shownOf(moved)).toEqual(shownOf(one));
      }),
    );
  });

  it("is nothing until someone asks for it", () => {
    expect(shownOf(UsualChoice)).toBeNull();
  });
});

describe("usualText", () => {
  it("has the name of who is signed in, and is always seen", async () => {
    const name = fc.option(fc.string({ minLength: 1 }), { nil: undefined });
    await fc.assert(
      fc.property(name, fc.date({ noInvalidDate: true }), (name, now) => {
        const text = usualText(name, now);
        expect(text).toContain(name ?? String(now.getFullYear()));
        const shown = shownOf({ ...UsualChoice, kind: "text", text });
        expect(shown).not.toBeNull();
      }),
    );
  });
});

describe("the stored choice", () => {
  it("comes back as it was", async () => {
    const stored = Schema.fromJsonString(ChoiceSchema);
    await fc.assert(
      fc.property(choice, (one) => {
        const text = Schema.encodeSync(stored)(one);
        // JSON has no negative zero, which is the same place.
        expect(Schema.decodeSync(stored)(text)).toEqual(
          JSON.parse(JSON.stringify(one)),
        );
      }),
    );
  });
});
