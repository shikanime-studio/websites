import type { SortieKind, SortieStatus } from "../../schema";
import { Cause, Effect, Exit, Layer, Option } from "effect";
import * as schema from "../../schema";
import { Database } from "../database";
import { openDatabase } from "../database-fixture";
import { Teller } from "../news/news";
import { StudioHandles } from "../people/handles";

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
    Layer.succeed(Database, db),
    Layer.succeed(Teller, (to, { words }) =>
      Effect.sync(() => {
        told.push(...to.map((id) => `${id}: ${words.en.title}`));
      }),
    ),
    // Nobody chose one in Accounts, so the copy of each page counts.
    Layer.succeed(StudioHandles, {
      holderOf: () => Effect.succeed(null),
      handleOf: () => Effect.succeed(null),
    }),
  );
  const run = <A, E>(
    effect: Effect.Effect<A, E, Database | StudioHandles | Teller>,
  ) => Effect.runPromiseExit(Effect.provide(effect, services));
  return { db, run, told };
}

/** A sortie that `client` asked of `owner`, and that `guest` joined. */
export async function planned({
  kind = "shoot",
  status = "requested",
}: { kind?: SortieKind; status?: SortieStatus } = {}) {
  const made = await studio();
  const { db } = made;
  await db.insert(schema.sorties).values({
    id: "1",
    title: "Picnic",
    kind,
    status,
    ledBy: "owner",
    requestedBy: "client",
    timezone: "Europe/Paris",
    shareToken: TOKEN,
    guests: [],
    createdAt: NOW,
    updatedAt: NOW,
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
