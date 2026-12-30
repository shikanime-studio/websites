import { Unfit } from "@shikanime-studio/sorties-sdk/contract";
import { LivePositionSchema } from "@shikanime-studio/sorties-sdk/live";
import { Effect, Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CharacterQuery,
  CoordinatesText,
  NewInvite,
  NewSortie,
  parseLinks,
  Profile,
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
  kind: "shoot",
  title: "Autumn portraits",
  description: "",
  locationName: "",
  locationAddress: "",
  timezone: "Europe/Paris",
  guests: [],
};
const profile = {
  headline: "",
  bio: "",
  location: "",
  instagram: "",
  links: [],
  acceptRequests: true,
};

describe("text from outside", () => {
  it("loses the spaces around it, and has a longest length", async () => {
    await fc.assert(
      fc.property(space, fc.nat(100), space, (before, length, after) => {
        const text = "x".repeat(length);
        const input = `${before}${text}${after}`;
        expect(takes(CharacterQuery, input)).toBe(length <= 80);
        if (length <= 80) expect(read(CharacterQuery, input)).toBe(text);
      }),
    );
  });

  it("is the same address or handle in capitals", async () => {
    await fc.assert(
      fc.property(space, word, (before, name) => {
        const email = `${name}@example.com`;
        const photographerEmail = `${before}${email.toUpperCase()}`;
        expect(
          read(NewSortie, { ...sortie, photographerEmail }).photographerEmail,
        ).toBe(email);
        const handle = `${name}-1`;
        const photographerHandle = `${before}${handle.toUpperCase()}`;
        expect(
          read(NewSortie, { ...sortie, photographerHandle }).photographerHandle,
        ).toBe(handle);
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
    [NewSortie, { ...sortie, photographerEmail: "mika" }, "an email address"],
    [
      NewSortie,
      { ...sortie, photographerHandle: "é" },
      "letters, digits or dashes",
    ],
    [
      Profile,
      { ...profile, links: [{ label: "", url: "mika" }] },
      "Expected a link",
    ],
    [ShareToken, "nope", "link"],
  ])("is said in words", (schema, input, words) => {
    expect(() => read(schema, input)).toThrow(words);
  });
});

describe("what cannot be taken", () => {
  const long = (over: number) =>
    fc.stringMatching(new RegExp(`^x{${over},${over + 50}}$`));
  const wrong = fc.oneof(
    fc.record({
      schema: fc.constant(NewSortie),
      input: fc
        .oneof(
          fc.constantFrom(" ", "").map((title) => ({ field: "title", title })),
          long(121).map((title) => ({ field: "title", title })),
          long(2001).map((description) => ({ field: "notes", description })),
          word.map((photographerEmail) => ({
            field: "email",
            photographerEmail,
          })),
          fc
            .oneof(fc.constantFrom("é", "a", "a b"), long(49))
            .map((photographerHandle) => ({
              field: "handle",
              photographerHandle,
            })),
          word.map((email) => ({
            field: "guests",
            guests: [{ name: "", email }],
          })),
          long(201).map((locationName) => ({ field: "other", locationName })),
        )
        .map((change) => ({ ...sortie, ...change })),
    }),
    fc.record({
      schema: fc.constant(Profile),
      input: fc
        .oneof(
          word.map((url) => ({ field: "links", links: [{ label: "", url }] })),
          long(401).map((bio) => ({ field: "other", bio })),
        )
        .map((change) => ({ ...profile, ...change })),
    }),
  );

  it("says which field it is", async () => {
    await fc.assert(
      fc.asyncProperty(wrong, async ({ schema, input }) => {
        const unfit = await Effect.runPromise(
          Effect.flip(take<Schema.ConstraintDecoder<unknown>>(schema, input)),
        );
        expect(unfit).toBeInstanceOf(Unfit);
        expect(unfit.field).toBe(input.field);
      }),
    );
  });
});

it("gives an invitation no name and no end, unless asked", () => {
  expect(read(NewInvite, { sortieId: "1", role: "assistant" })).toEqual({
    sortieId: "1",
    role: "assistant",
    label: "",
    days: 0,
  });
});

describe("the links of a profile", () => {
  it("come back as they were kept", async () => {
    const link = fc.record({ label: fc.string(), url: fc.webUrl() });
    await fc.assert(
      fc.property(fc.array(link), (links) => {
        expect(parseLinks(JSON.stringify(links))).toEqual(links);
      }),
    );
  });

  it("are none when they cannot be read", async () => {
    await fc.assert(
      fc.property(fc.string(), fc.integer(), (text, number) => {
        expect(parseLinks(`${text}[`)).toEqual([]);
        expect(parseLinks(JSON.stringify([number]))).toEqual([]);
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
