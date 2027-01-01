import type { Database } from "@shikanime-studio/platform";
import type {
  WrittenArtistType,
  WrittenItemType,
} from "@shikanime-studio/reiya-sdk/own-merch";
import { Effect, Exit } from "effect";
import * as fc from "fast-check";
import { openDatabase } from "./database";

/** Artists with merch of their own, for the tests of `lib/own-merch`. */

export const now = new Date("2027-06-15T12:00:00Z");

/** More room than any test needs. */
export const room = {
  mostItems: 100,
  mostOwnBytes: 1e6,
  mostPictureBytes: 1e6,
};

const name = fc.stringMatching(/^[a-z]{1,20}$/);

export const writtenArtist = (
  fairs: readonly string[],
): fc.Arbitrary<WrittenArtistType> =>
  fc.record({
    ...{ name, about: fc.oneof(name, fc.constant("")) },
    links: fc.uniqueArray(fc.webUrl(), { maxLength: 6 }),
    conventions: fc.subarray([...fairs]),
  });

const price = fc
  .record({
    currency: fc.constantFrom("EUR", "JPY", "USD"),
    from: fc.nat(1e6),
    more: fc.nat(1e6),
  })
  .map(({ currency, from, more }) => ({ currency, from, to: from + more }));

/** A piece without pictures, which have to be added first. */
export const writtenItem: fc.Arbitrary<WrittenItemType> = fc.record({
  ...{ name, about: fc.oneof(name, fc.constant("")) },
  category: fc.constantFrom(null, "mugs", "prints"),
  price: fc.option(price),
  shopUrl: fc.constantFrom(null, "https://shop.example/a"),
  availability: fc.constantFrom("available", "unavailable"),
  pictures: fc.constant([]),
});

/** Reiya with these people, and a fair on each of these days. */
export function withPeople(
  people: readonly string[],
  fairs: Readonly<Record<string, string>> = {},
) {
  const { sqlite, db, layer, all } = openDatabase();
  for (const person of people)
    sqlite
      .prepare(
        "INSERT INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (?, '', ?, 1, 0, 0)",
      )
      .run(person, `${person}@example.com`);
  for (const [slug, day] of Object.entries(fairs))
    sqlite
      .prepare(
        "INSERT INTO event (id, slug, name, description, starts_on, ends_on, created_at, updated_at) VALUES (?, ?, ?, '', ?, ?, 0, 0)",
      )
      .run(slug, slug, slug, day, day);
  const run = <A, E>(work: Effect.Effect<A, E, Database.Database>) =>
    Effect.runPromise(Effect.provide(work, layer));
  /** The name of the error that it ends with. */
  const refusal = async <A, E extends { readonly _tag: string }>(
    work: Effect.Effect<A, E, Database.Database>,
  ) => {
    const ended = await run(Effect.exit(Effect.flip(work)));
    return Exit.isSuccess(ended) ? ended.value._tag : null;
  };
  return { db, all, run, refusal };
}
