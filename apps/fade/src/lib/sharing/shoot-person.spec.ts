import { ShootTaskSchema } from "@shikanime-studio/fade-sdk/shoot";
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isSamePerson, personFrom } from "./shoot-person";

const task = fc.constantFrom(...ShootTaskSchema.literals);
const name = fc.stringMatching(/^[a-z]([a-z ]{0,20}[a-z])?$/);
const word = fc.stringMatching(/^[a-z]{1,12}$/);
const address = fc
  .tuple(word, word, word)
  .map(([who, site, end]) => ({ who, email: `${who}@${site}.${end}` }));
const around = fc.constantFrom("", " ", "  ");

describe("personFrom", () => {
  it("takes a name, and invites nobody by it", async () => {
    await fc.assert(
      fc.property(name, task, around, (name, task, space) => {
        expect(personFrom(space + name + space, task)).toEqual(
          Option.some({ name, task, email: null }),
        );
      }),
    );
  });

  it("shows no more of an address than what is before its sign", async () => {
    await fc.assert(
      fc.property(address, task, around, ({ who, email }, task, space) => {
        expect(personFrom(space + email + space, task)).toEqual(
          Option.some({ name: who, task, email }),
        );
      }),
    );
  });

  it("takes nothing that is neither", async () => {
    const neither = fc.oneof(
      around,
      word.map((who) => `${who}@`),
      word.map((site) => `@${site}.com`),
      fc.tuple(word, word).map(([who, site]) => `${who}@${site}`),
    );
    await fc.assert(
      fc.property(neither, task, (text, task) => {
        expect(personFrom(text, task)).toEqual(Option.none());
      }),
    );
  });
});

describe("isSamePerson", () => {
  it("goes by the address, or else by the name, and by what they do", async () => {
    await fc.assert(
      fc.property(address, name, task, task, ({ who, email }, name, a, b) => {
        const invited = { name: who, task: a, email };
        const shouted = { name, task: b, email: email.toUpperCase() };
        expect(isSamePerson(invited, shouted)).toBe(a === b);
        expect(isSamePerson(invited, { ...invited, email: null })).toBe(false);
      }),
    );
  });
});
