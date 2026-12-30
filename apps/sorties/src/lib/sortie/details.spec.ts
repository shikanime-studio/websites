// @vitest-environment node
import { Effect, Exit, Layer } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { Database } from "../database";
import { openDatabase } from "../database-fixture";
import { setGuests, setNotes } from "./details";

const TOKEN = "0123456789abcdef01234567";
const NOW = new Date("2026-06-01T08:00:00Z");
const PEOPLE = ["owner", "guest", "stranger"] as const;
const emailOf = (id: string) => `${id}@example.com`;

const word = fc.stringMatching(/^[a-z]{1,8}$/);
const guest = fc.record({ name: word, email: word.map(emailOf) });
const guests = fc.uniqueArray(guest, {
  maxLength: 20,
  selector: ({ email }) => email,
});
const others = fc.constantFrom("guest", "stranger");

/** An outing of `owner`, that `guest` joined. */
async function outing() {
  const db = openDatabase();
  for (const id of PEOPLE) {
    await db.insert(schema.users).values({
      id,
      name: id,
      email: emailOf(id),
      emailVerified: true,
      createdAt: NOW,
      updatedAt: NOW,
    });
  }
  await db.insert(schema.sorties).values({
    id: "1",
    title: "Picnic",
    kind: "outing",
    status: "accepted",
    ledBy: "owner",
    requestedBy: "owner",
    timezone: "Europe/Paris",
    shareToken: TOKEN,
    guests: [],
    createdAt: NOW,
    updatedAt: NOW,
  });
  await db
    .insert(schema.sortieAttendees)
    .values({ sortieId: "1", userId: "guest", createdAt: NOW });
  const run = <A, E>(effect: Effect.Effect<A, E, Database>) =>
    Effect.runPromiseExit(
      effect.pipe(Effect.provide(Layer.succeed(Database, db))),
    );
  const kept = async () => (await db.select().from(schema.sorties))[0];
  return { run, kept };
}

describe("the notes and the guests of a sortie", () => {
  it("are the last ones that the owner gave", async () => {
    const { run, kept } = await outing();
    await fc.assert(
      fc.asyncProperty(fc.string(), guests, async (notes, guests) => {
        expect(
          Exit.isSuccess(await run(setNotes("owner", { token: TOKEN, notes }))),
        ).toBe(true);
        expect(
          Exit.isSuccess(
            await run(setGuests("owner", { token: TOKEN, guests })),
          ),
        ).toBe(true);
        expect(await kept()).toMatchObject({
          description: notes.trim() || null,
          guests,
        });
      }),
      { numRuns: 40 },
    );
  });

  it("stay as they are for anyone else, and for what is no address", async () => {
    const { run, kept } = await outing();
    const before = await kept();
    await fc.assert(
      fc.asyncProperty(others, word, guests, async (id, notes, guests) => {
        const exits = [
          await run(setNotes(id, { token: TOKEN, notes })),
          await run(setGuests(id, { token: TOKEN, guests })),
          await run(
            setGuests("owner", {
              token: TOKEN,
              guests: [...guests, { name: "", email: notes }],
            }),
          ),
        ];
        expect(exits.every(Exit.isFailure)).toBe(true);
        expect(await kept()).toEqual(before);
      }),
      { numRuns: 40 },
    );
  });
});
