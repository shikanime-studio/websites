import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  builtFile,
  MostName,
  MostText,
  placesOf,
  plainOf,
  scrub,
} from "./scrub";

const words = fc
  .array(fc.constantFrom("could", "not", "read", "the", "drive"), {
    maxLength: 8,
  })
  .map((all) => all.join(" "));
const letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const token = fc.string({
  unit: fc.constantFrom(...letters, ..."0123456789_-"),
  minLength: 32,
  maxLength: 80,
});
const place = fc
  .tuple(
    fc.integer({ min: -180, max: 180 }),
    fc.integer({ min: 100, max: 1e6 }),
  )
  .map(([whole, part]) => `${whole}.${part}`);

const secrets = {
  "an email": fc.emailAddress(),
  "an address": fc.webUrl({ withQueryParameters: true, withFragments: true }),
  "an id": fc.uuid(),
  "a token": token,
  "a short token": fc
    .stringMatching(/^[a-z]{4,12}$/)
    .map((key) => `Bearer ${key}`),
  "an IP address": fc.ipV4(),
  "a position": place,
  "a value for the database": fc
    .string({ minLength: 1 })
    .map((value) => `params: ${value}`),
};

describe("scrub", () => {
  it.each(Object.entries(secrets))("takes out %s", async (_, secret) => {
    await fc.assert(
      fc.property(words, secret, words, (before, hidden, after) => {
        const left = scrub(`${before} ${hidden} ${after}`);
        expect(left).toMatch(/\[[a-z ]+\]/);
        const kept = hidden.startsWith("params: ") ? "params: [left out]" : "";
        if (kept) expect(left).toBe(`${before} ${kept}`);
        else expect(left).not.toContain(hidden);
      }),
    );
  });

  it("leaves words and small numbers alone", async () => {
    await fc.assert(
      fc.property(words, fc.nat(1e6), (text, count) => {
        const whole = `${text} ${count}`;
        expect(scrub(whole)).toBe(whole);
      }),
    );
  });

  it("is never long", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.string({ maxLength: 5000, size: "max" }),
          ...Object.values(secrets),
        ),
        (text) => {
          expect(scrub(text).length).toBeLessThanOrEqual(MostText);
        },
      ),
    );
  });
});

describe("placesOf", () => {
  const frames = fc.array(
    fc.record({
      name: fc.constantFrom("read", "Drive.list", "async keep"),
      file: fc.constantFrom("server.js", "drive-store.ts", "index.mjs"),
      row: fc.nat(),
      column: fc.nat(),
    }),
    { maxLength: 10 },
  );

  it("keeps each place, and not the message above them", async () => {
    await fc.assert(
      fc.property(fc.emailAddress(), frames, (email, all) => {
        const stack = [
          `Error: ${email} is taken`,
          ...all.map(
            ({ name, file, row, column }) =>
              `    at ${name} (file:///home/${email}/${file}:${row}:${column})`,
          ),
        ].join("\n");
        expect(placesOf(stack)).toBe(
          all
            .map(
              ({ name, file, row, column }) =>
                `${name.replace("async ", "")} ${file}:${row}:${column}`,
            )
            .join("\n"),
        );
      }),
    );
  });

  it("takes the version of a file off, and long names short", () => {
    const name = "a".repeat(300);
    expect(placesOf(`at ${name} (https://a.test/x/b.ts?v=12:3:4)`)).toBe(
      `${name.slice(0, MostName)} b.ts:3:4`,
    );
  });

  it.each(["-", "-.js?", "a@", "/", ":1", "at (", " "])(
    "isn't held up by a text of many %j",
    (part) => {
      for (const start of ["at ", "@http://", "at x ("]) {
        const stack = `${start}${part.repeat(200_000)}`;
        expect(placesOf(stack)).toBe("");
        expect(placesOf(`${stack}:1:2`).length).toBeLessThan(400);
      }
    },
  );
});

describe("plainOf", () => {
  it("has no text of an object but its tag", async () => {
    await fc.assert(
      fc.property(
        fc.object(),
        fc.constantFrom("Full", "NameTaken"),
        (value, _tag) => {
          const plain = plainOf({ ...value, _tag });
          expect(plain).toMatchObject({ _tag });
          for (const [key, part] of Object.entries(plain ?? {})) {
            if (key !== "_tag")
              expect(typeof part).toMatch(/^(?:number|boolean)$/);
          }
        },
      ),
    );
  });
});

describe("builtFile", () => {
  it("keeps the folder of a build, and no other", async () => {
    await fc.assert(
      fc.property(
        fc.emailAddress(),
        fc.stringMatching(/^[a-z]{1,8}\.js$/),
        fc.constantFrom("assets/", ""),
        (email, name, folder) => {
          const stack = `at read (file:///home/${email}/${folder}${name}:1:2)`;
          expect(placesOf(stack, builtFile)).toBe(`read ${folder}${name}:1:2`);
          expect(placesOf(stack)).toBe(`read ${name}:1:2`);
        },
      ),
    );
  });
});
