import { Database } from "@shikanime-studio/platform";
import { Cause, Effect, Exit, Layer, Option } from "effect";
import { Teller } from "../lib/news/news";
import * as schema from "../schema";
import { openDatabase } from "./database";

export const TOKEN = "0123456789abcdef01234567";
export const NOW = new Date("2026-06-01T08:00:00Z");
export const PEOPLE = ["owner", "client", "guest", "stranger"] as const;
export type PersonId = (typeof PEOPLE)[number];
export const emailOf = (id: string) => `${id}@example.com`;
export const personOf = (id: string) => ({ id, name: id });

/** The app with four people, and what each of them was told. */
export async function studio() {
  const db = openDatabase();
  for (const id of PEOPLE) {
    await db.insert(schema.users).values({
      ...personOf(id),
      email: emailOf(id),
      emailVerified: true,
      createdAt: NOW,
      updatedAt: NOW,
    });
  }
  const told: string[] = [];
  const services = Layer.mergeAll(
    Layer.succeed(Database.Database, db),
    Layer.succeed(Teller, (to, { words }) =>
      Effect.sync(() => {
        told.push(...to.map((id) => `${id}: ${words.en.title}`));
      }),
    ),
  );
  const run = <A, E>(effect: Effect.Effect<A, E, Database.Database | Teller>) =>
    Effect.runPromiseExit(Effect.provide(effect, services));
  return { db, run, told };
}

type Row = typeof schema.sorties.$inferInsert;

/** A sortie of `owner` that `guest` joined. `row` makes it one from before. */
export async function planned(row: Partial<Row> = {}) {
  const made = await studio();
  const { db } = made;
  await db.insert(schema.sorties).values({
    id: "1",
    title: "Picnic",
    ledBy: "owner",
    requestedBy: "owner",
    timezone: "Europe/Paris",
    shareToken: TOKEN,
    guests: [],
    createdAt: NOW,
    updatedAt: NOW,
    ...row,
  });
  await db
    .insert(schema.sortieAttendees)
    .values({ sortieId: "1", userId: "guest", createdAt: NOW });
  const kept = async () => (await db.select().from(schema.sorties))[0];
  return { ...made, kept };
}

/** What something was refused with, or null when it was not. */
export const refusalIn = <A, E>(exit: Exit.Exit<A, E>): E | null =>
  Exit.isSuccess(exit)
    ? null
    : Option.getOrNull(Cause.findErrorOption(exit.cause));
