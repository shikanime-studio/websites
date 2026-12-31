import { Unfit } from "@shikanime-studio/sorties-sdk/contract";
import { LivePositionSchema } from "@shikanime-studio/sorties-sdk/live";
import { Effect, Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CoordinatesText,
  NewSortie,
  Notes,
  read,
  readId,
  ShareToken,
  take,
} from "./inputs";

const space = fc.constantFrom("", " ", "\t", "\n ");
const word = fc.stringMatching(/^[a-z]{1,8}$/);
const takes = (schema: Schema.ConstraintDecoder<unknown>, input: unknown) =>
  Option.isSome(Schema.decodeUnknownOption(schema)(input));

const sortie = {
  title: "Autumn portraits",
  description: "",
  locationName: "",
  locationAddress: "",
  timezone: "Europe/Paris",
  guests: [],
};
describe("text from outside", () => {
  it("loses the spaces around it, and has a longest length", async () => {
    await fc.assert(
      fc.property(space, fc.nat(2100), space, (before, length, after) => {
        const text = "x".repeat(length);
        const input = `${before}${text}${after}`;
        expect(takes(Notes, input)).toBe(length <= 2000);
        if (length <= 2000) expect(read(Notes, input)).toBe(text);
      }),
    );
  });

  it("is the same address in capitals", async () => {
    await fc.assert(
      fc.property(space, word, (before, name) => {
        const email = `${name}@example.com`;
        const typed = { name, email: `${before}${email.toUpperCase()}` };
        expect(read(NewSortie, { ...sortie, guests: [typed] }).guests).toEqual([
          { name, email },
        ]);
      }),
    );
  });
});

describe("ids from outside", () => {
  const known = fc.oneof(fc.uuid(), fc.integer({ min: 1 }).map(String));

  it("are taken as they were made, also in an address", async () => {
    await fc.assert(
      fc.property(known, (id) => {
        // The router reads the ids of an address twice.
        expect(readId(readId(id))).toBe(id);
      }),
    );
  });

  it("hold nothing that means more in an address or a key", async () => {
    const other = fc.constantFrom("/", ".", "?", "#", "%", " ", "\n");
    await fc.assert(
      fc.property(known, other, known, (before, sign, after) => {
        expect(() => readId(`${before}${sign}${after}`)).toThrow();
      }),
    );
    expect(() => readId("")).toThrow();
    expect(() => readId(1)).toThrow();
  });
});

describe("numbers from outside", () => {
  it("are a position on Earth, or nothing", async () => {
    const degrees = fc.oneof(
      fc.double({ min: -200, max: 200 }),
      fc.constantFrom(-180, -90, 90, 180),
    );
    await fc.assert(
      fc.property(degrees, degrees, (lat, lng) => {
        const isOnEarth = Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
        expect(takes(LivePositionSchema, { lat, lng, accuracy: 0 })).toBe(
          isOnEarth,
        );
      }),
    );
    expect(takes(CoordinatesText, "48.85,-2.35")).toBe(true);
    expect(takes(CoordinatesText, "48.85")).toBe(false);
  });
});

describe("what is wrong", () => {
  it.each([
    [NewSortie, { ...sortie, title: " " }, "title"],
    [NewSortie, { ...sortie, timezone: "Mars/Olympus" }, "Unknown timezone"],
    [NewSortie, { ...sortie, startsLocal: "soon" }, "YYYY-MM-DD"],
    [
      NewSortie,
      { ...sortie, guests: [{ name: "", email: "mika" }] },
      "an email address",
    ],
    [ShareToken, "nope", "link"],
  ])("is said in words", (schema, input, words) => {
    expect(() => read(schema, input)).toThrow(words);
  });
});

describe("what cannot be taken", () => {
  const long = (over: number) =>
    fc.stringMatching(new RegExp(`^x{${over},${over + 50}}$`));
  const wrong = fc
    .oneof(
      fc.constantFrom(" ", "").map((title) => ({ field: "title", title })),
      long(121).map((title) => ({ field: "title", title })),
      long(2001).map((description) => ({ field: "notes", description })),
      word.map((email) => ({
        field: "guests",
        guests: [{ name: "", email }],
      })),
      long(201).map((locationName) => ({ field: "other", locationName })),
    )
    .map((change) => ({ ...sortie, ...change }));

  it("says which field it is", async () => {
    await fc.assert(
      fc.asyncProperty(wrong, async (input) => {
        const unfit = await Effect.runPromise(
          Effect.flip(take(NewSortie, input)),
        );
        expect(unfit).toBeInstanceOf(Unfit);
        expect(unfit.field).toBe(input.field);
      }),
    );
  });
});

describe("coordinates", () => {
  it("are the two numbers of the address", async () => {
    const number = fc.integer({ min: -9e6, max: 9e6 }).map((n) => n / 1e5);
    await fc.assert(
      fc.property(number, number, (lat, lon) => {
        fc.pre(!/e/.test(`${lat}${lon}`));
        expect(read(CoordinatesText, `${lat},${lon}`)).toEqual([lat, lon]);
      }),
    );
  });
});
