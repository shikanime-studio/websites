import type { CastEntry, CharacterEntry } from "./cast";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  castOf,
  charactersLine,
  charactersText,
  createInviteToken,
  inviteUrl,
  isInviteToken,
  isInviteUsable,
  normalizeCast,
  normalizeCharacters,
  parseCharacterInput,
  SORTIE_ROLES,
} from "./cast";

const HalfCharacter = /\p{Surrogate}/u;

/** Few letters, so that people often have the same name, and long ones too. */
const names = fc.oneof(
  fc.string({ unit: fc.constantFrom("a", "A", " "), maxLength: 4 }),
  fc.string({ unit: "grapheme", minLength: 60, maxLength: 100 }),
);
const casts = fc.array(
  fc.record<CastEntry>({ role: fc.constantFrom(...SORTIE_ROLES), name: names }),
  { maxLength: 30 },
);
const characters = fc.array(
  fc.record<CharacterEntry>({ name: names, series: names }),
  { maxLength: 30 },
);

/** What holds for a cast and for the characters alike. */
function laws<Entry extends { name: string }>({
  entries,
  normalize,
  most,
  keyOf,
}: {
  entries: fc.Arbitrary<Entry[]>;
  normalize: (all: Entry[]) => Entry[];
  most: number;
  keyOf: (entry: Entry) => string;
}) {
  it("changes nothing the second time", async () => {
    await fc.assert(
      fc.property(entries, (all) => {
        const once = normalize(all);
        expect(normalize(once)).toEqual(once);
      }),
    );
  });

  it("keeps whole names, none empty, too long or twice", async () => {
    await fc.assert(
      fc.property(entries, (all) => {
        const kept = normalize(all);
        expect(new Set(kept.map(keyOf)).size).toBe(kept.length);
        expect(kept.length).toBeLessThanOrEqual(most);
        for (const { name } of kept) {
          expect(name).toBe(name.trim());
          expect(name).not.toBe("");
          expect(name.length).toBeLessThanOrEqual(80);
          expect(name).not.toMatch(HalfCharacter);
        }
      }),
    );
  });

  it("loses nobody while there is room, and keeps the order", async () => {
    await fc.assert(
      fc.property(entries, (all) => {
        const wanted = [
          ...new Set(all.flatMap((entry) => normalize([entry])).map(keyOf)),
        ];
        expect(normalize(all).map(keyOf)).toEqual(wanted.slice(0, most));
      }),
    );
  });
}

describe("a cast", () => {
  laws({
    entries: casts,
    normalize: normalizeCast,
    most: 12,
    keyOf: ({ role, name }) => `${role}:${name.toLowerCase()}`,
  });
});

describe("the characters", () => {
  laws({
    entries: characters,
    normalize: normalizeCharacters,
    most: 8,
    keyOf: ({ name, series }) =>
      JSON.stringify([name.toLowerCase(), series.toLowerCase()]),
  });

  const words = fc.stringMatching(/^[a-z0-9]{1,8}(?: [a-z0-9]{1,8}){0,2}$/);
  /** A series can have a year or an edition after it: "Fate (2004)". */
  const series = fc
    .tuple(words, fc.option(words))
    .map(([name, edition]) => (edition ? `${name} (${edition})` : name));

  it("are read back as they are written on the page", async () => {
    await fc.assert(
      fc.property(words, series, (name, from) => {
        const character = { name, series: from };
        expect(
          parseCharacterInput(charactersText([{ ...character, id: "id" }])),
        ).toEqual(character);
        expect(parseCharacterInput(` ${name} — ${from} `)).toEqual(character);
      }),
    );
  });

  it("are listed on one line, of 120 characters at most", async () => {
    await fc.assert(
      fc.property(characters, (all) => {
        const line = charactersLine(all);
        expect(line.length).toBeLessThanOrEqual(120);
        const first = all[0]?.name.slice(0, 120) ?? "";
        expect(line.startsWith(first)).toBe(true);
      }),
    );
  });

  it("are a name alone without a series", async () => {
    await fc.assert(
      fc.property(words, (name) => {
        expect(parseCharacterInput(` ${name}`)).toEqual({ name, series: "" });
      }),
    );
  });

  it("have a name, whatever was typed, unless nothing was", async () => {
    await fc.assert(
      fc.property(
        fc.string({ unit: fc.constantFrom("a", " ", "(", ")", "—") }),
        (typed) => {
          const read = parseCharacterInput(typed);
          expect(read === null).toBe(typed.trim() === "");
          expect(read?.name).not.toBe("");
        },
      ),
    );
  });
});

describe("invitation links", () => {
  const tokens = fc.stringMatching(/^[0-9a-f]{32}$/);

  it("have a token of their own that is taken for one", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 2, max: 20 }), (count) => {
        const made = Array.from({ length: count }, createInviteToken);
        expect(made.every(isInviteToken)).toBe(true);
        expect(new Set(made).size).toBe(count);
      }),
    );
  });

  it("refuse a token with any letter wrong, missing or too many", async () => {
    await fc.assert(
      fc.property(
        tokens,
        fc.nat({ max: 31 }),
        fc
          .string({ minLength: 1, maxLength: 1 })
          .filter((letter) => !/[0-9a-f]/.test(letter)),
        (token, at, letter) => {
          const [before, after] = [token.slice(0, at), token.slice(at + 1)];
          expect(isInviteToken(token)).toBe(true);
          expect(isInviteToken(before + letter + after)).toBe(false);
          expect(isInviteToken(before + after)).toBe(false);
          expect(isInviteToken(`${token}${letter}`)).toBe(false);
        },
      ),
    );
  });

  it("lead to the page of the sortie with the invitation", async () => {
    await fc.assert(
      fc.property(tokens, tokens, fc.webUrl(), (share, invite, site) => {
        const url = new URL(inviteUrl(share, invite), site);
        expect(url.pathname).toBe(`/s/${share}`);
        expect(url.searchParams.get("invite")).toBe(invite);
      }),
    );
  });

  it("work until they expire or are taken back, never after", async () => {
    const instants = fc.date({ noInvalidDate: true });
    await fc.assert(
      fc.property(
        fc.option(instants),
        fc.option(instants),
        instants,
        (revokedAt, expiresAt, now) => {
          expect(isInviteUsable({ revokedAt, expiresAt }, now)).toBe(
            revokedAt === null && (expiresAt === null || now < expiresAt),
          );
        },
      ),
    );
  });
});

describe("castOf", () => {
  const name = fc.constantFrom("Aiko", "Ren", "Yui");
  const role = fc.constantFrom("photographer", "cosplayer", "assistant");
  const named: fc.Arbitrary<CastEntry[]> = fc.array(fc.record({ role, name }));

  it("has someone who leads, and whoever asked them to", async () => {
    await fc.assert(
      fc.property(named, name, fc.option(name), (named, lead, asker) => {
        const cast = castOf(named, lead, asker);
        expect(cast.some((entry) => entry.role === "photographer")).toBe(true);
        if (asker !== null) {
          expect(cast.map((entry) => entry.name)).toContain(asker);
        }
      }),
    );
  });

  it("keeps those who were named, and adds no one twice", async () => {
    await fc.assert(
      fc.property(named, name, fc.option(name), (named, lead, asker) => {
        const cast = castOf(named, lead, asker);
        expect(cast.filter((entry) => named.includes(entry))).toEqual(named);
        // Whoever is complete already stays as they are.
        expect(castOf(cast, lead, asker)).toEqual(cast);
      }),
    );
  });
});
