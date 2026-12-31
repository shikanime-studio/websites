import type { Invitation } from "@shikanime-studio/sorties-sdk/invitation";
import type { Db } from "../lib/links/database";
import { Handles } from "@shikanime-studio/accounts-sdk/handles";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { Invitations } from "@shikanime-studio/sorties-sdk/invitation";
import { Effect, Layer, Option } from "effect";
import { Database } from "../lib/links/database";
import { accounts, users } from "../schema";
import { openDatabase } from "./database";

/** What the other apps know. Null while they do not answer. */
export interface Around {
  /** The handles in Accounts, each with who has it. */
  handles: Readonly<Record<string, string>> | null;
  sorties: readonly Invitation[] | null;
}

export const SortiesSite = "https://sorties.test";
export const linkOf = (token: string) => `${SortiesSite}/s/${token}`;

/** Each has another id here than in Accounts. */
export const inAccounts = (person: string) => `accounts-${person}`;

const away = Effect.fail(new AppAway({ cause: "for the test" }));

const orAway = <T, A>(known: T | null, read: (known: T) => A) =>
  Effect.suspend(() => (known === null ? away : Effect.succeed(read(known))));

const handlesOf = (around: Around) =>
  Layer.succeed(Handles, {
    handleOf: (person) =>
      Effect.suspend(() =>
        orAway(around.handles, (known) =>
          Option.fromUndefinedOr(
            Object.keys(known).find(
              (each) => inAccounts(known[each] ?? "") === person,
            ),
          ),
        ),
      ),
    holderOf: (handle) =>
      Effect.suspend(() =>
        orAway(around.handles, (known) =>
          Option.map(Option.fromUndefinedOr(known[handle]), inAccounts),
        ),
      ),
  });

const sortiesOf = (around: Around) =>
  Layer.succeed(Invitations, {
    read: (tokens) =>
      Effect.suspend(() =>
        orAway(around.sorties, (known) =>
          known.filter(({ token }) => tokens.includes(token)),
        ),
      ),
  });

async function arrive(db: Db, people: readonly string[]) {
  const times = { createdAt: new Date(0), updatedAt: new Date(0) };
  await db.insert(users).values(
    people.map((id) => ({
      ...{ id, name: id, email: `${id}@example.com`, emailVerified: true },
      ...times,
    })),
  );
  await db.insert(accounts).values(
    people.map((id) => ({
      ...{ id, userId: id, accountId: inAccounts(id), providerId: "accounts" },
      ...times,
    })),
  );
}

/** Links with these people in it, and the apps around it, which can change. */
export async function linksWith(
  people: readonly string[],
  around: Around = { handles: {}, sorties: [] },
) {
  const db = openDatabase();
  await arrive(db, people);
  const world = Layer.mergeAll(
    Layer.succeed(Database, db),
    handlesOf(around),
    sortiesOf(around),
  );
  const run = <A, E>(
    effect: Effect.Effect<A, E, Database | Handles | Invitations>,
  ) => Effect.runPromise(Effect.provide(effect, world));
  return { around, run };
}
