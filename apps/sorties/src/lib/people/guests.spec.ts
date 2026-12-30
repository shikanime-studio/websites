import type { KnownPerson } from "@shikanime-studio/sorties-sdk/contract";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  everyone,
  findGuests,
  guestsOf,
  withGuests,
  withStudioPeople,
} from "./guests";

const word = fc.stringMatching(/^[a-z]{2,8}$/);
const email = fc.tuple(word, word).map(([a, b]) => `${a}@${b}.com`);
const guest = fc.record({
  name: fc.oneof(
    fc.constant(""),
    fc.tuple(word, word).map((both) => both.join(" ")),
  ),
  email,
});
const people: fc.Arbitrary<Array<typeof KnownPerson.Type>> = fc.uniqueArray(
  fc.tuple(guest, fc.boolean()).map(([person, hasAccount]) => ({
    ...person,
    hasAccount,
  })),
  { selector: (person) => person.email },
);
const emailsOf = (items: ReturnType<typeof findGuests>) =>
  items.flatMap((item) => guestsOf(item).map((each) => each.email));

describe("findGuests", () => {
  it("finds someone by any part of their name or address, however written", async () => {
    await fc.assert(
      fc.property(people, guest, fc.boolean(), (others, person, isLoud) => {
        const known = [
          ...others.filter((each) => each.email !== person.email),
          { ...person, hasAccount: true },
        ];
        for (const part of [
          ...person.name.split(" "),
          person.email.slice(0, 3),
          person.email,
        ]) {
          const text = isLoud
            ? part.toUpperCase().replaceAll("E", "É")
            : ` ${part} `;
          expect(emailsOf(findGuests(text, known))).toContain(person.email);
        }
      }),
    );
  });

  it("offers only known people, for what is no address", async () => {
    await fc.assert(
      fc.property(people, word, (known, text) => {
        const found = findGuests(text, known);
        const all = everyone(known);
        expect(all).toEqual(expect.arrayContaining(found));
        for (const { label, id } of found) {
          expect(`${label} ${id}`).toContain(text);
        }
      }),
    );
  });

  it("offers whoever is typed or pasted by address first", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(guest, {
          minLength: 1,
          maxLength: 5,
          selector: (each) => each.email,
        }),
        (typed) => {
          const text = typed
            .map(({ name, email }) => (name ? `${name} <${email}>` : email))
            .join(", ");
          const [first] = findGuests(text, []);
          expect(first?.auxiliaryData).toEqual({ kind: "new", guests: typed });
        },
      ),
    );
  });

  it("offers nobody twice", async () => {
    await fc.assert(
      fc.property(people, fc.oneof(word, email), (known, text) => {
        for (const asked of [text, ...known.map((each) => each.email)]) {
          const emails = emailsOf(findGuests(asked, known));
          expect(new Set(emails).size).toBe(emails.length);
        }
      }),
    );
  });
});

describe("withStudioPeople", () => {
  it("offers everyone who was found once, after the people one knows", async () => {
    await fc.assert(
      fc.property(
        people,
        fc.uniqueArray(
          fc.record({
            id: fc.uuid(),
            name: word,
            image: fc.constant(null),
            isKnown: fc.boolean(),
          }),
          { selector: ({ id }) => id },
        ),
        word,
        (known, others, text) => {
          // Accounts names who is known too, with the address they have here.
          const found = others.map(({ isKnown, ...person }, at) => ({
            ...person,
            email: isKnown ? (known[at]?.email ?? null) : null,
          }));
          const guests = findGuests(text, known);
          const items = withStudioPeople(guests, found);
          expect(items.slice(0, guests.length)).toEqual(guests);
          const ids = items.map(({ id }) => id);
          expect(new Set(ids).size).toBe(ids.length);
          for (const { id, email } of found) expect(ids).toContain(email ?? id);
          expect(items.length).toBeLessThanOrEqual(
            guests.length + found.length,
          );
        },
      ),
    );
  });
});

describe("withGuests", () => {
  it("keeps everyone once, in their order, as they were first", async () => {
    await fc.assert(
      fc.property(fc.array(guest), fc.array(guest), (guests, added) => {
        const all = [...guests, ...added];
        expect(withGuests(guests, added)).toEqual(
          all.filter(
            ({ email }, at) =>
              all.findIndex((each) => each.email === email) === at,
          ),
        );
      }),
    );
  });
});
