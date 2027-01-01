import type {
  FoundPerson,
  NobodyFound,
} from "@shikanime-studio/accounts-sdk/people";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { Permission } from "../delivery/transfert";
import type { PeoplePolicy } from "../policy";
import type { Guest } from "../sortie/sharing";
import { People } from "@shikanime-studio/accounts-sdk/people";
import { Database } from "@shikanime-studio/platform";
import {
  AccountsAway,
  NotConnected,
} from "@shikanime-studio/sorties-sdk/contract";
import { and, eq, inArray } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import * as schema from "../../schema";
import { permissionOf } from "../delivery/rights";
import { knownPeople } from "./known-people";

type Refusal = NotConnected | AccountsAway;

/** The people of Accounts who agreed to be found by their name. */
export class StudioPeople extends Context.Service<
  StudioPeople,
  {
    /** Without their address. */
    readonly find: (
      permission: Permission,
      name: string,
    ) => Effect.Effect<readonly FoundPerson[], Refusal>;
    /** Their address, for who invites them. */
    readonly invite: (
      permission: Permission,
      person: string,
    ) => Effect.Effect<Guest, Refusal | NobodyFound>;
  }
>()("@shikanime-studio/sorties/StudioPeople") {}

/** Accounts, with its tokens that `tokenOf` finds. */
export const studioPeople = (
  /** Fails when Accounts gives none, as after someone took it back. */
  tokenOf: (permission: Permission) => Promise<string>,
) =>
  Layer.effect(
    StudioPeople,
    Effect.map(People, (people) => {
      const tokenFor = (permission: Permission) =>
        Effect.tryPromise({
          try: () => tokenOf(permission),
          catch: () => new NotConnected(),
        });
      const refused = {
        NotAuthorized: () => Effect.fail(new NotConnected()),
        AppAway: (cause: AppAway) => Effect.fail(new AccountsAway({ cause })),
      };
      return {
        find: (permission, name) =>
          tokenFor(permission).pipe(
            Effect.flatMap((token) => people.find({ token, name })),
            Effect.catchTags(refused),
          ),
        invite: (permission, person) =>
          tokenFor(permission).pipe(
            Effect.flatMap((token) => people.invite({ token, person })),
            Effect.catchTags(refused),
          ),
      };
    }),
  );

const permissionToFind = Effect.fnUntraced(function* (userId: string) {
  return (yield* permissionOf("people", userId)) ?? (yield* new NotConnected());
});

/** The addresses that these people of Accounts have here, by their id there. */
const addressesOf = Effect.fnUntraced(function* (people: readonly string[]) {
  const db = yield* Database.Database;
  const here = yield* Effect.promise(() =>
    db
      .select({ person: schema.accounts.accountId, email: schema.users.email })
      .from(schema.accounts)
      .innerJoin(schema.users, eq(schema.users.id, schema.accounts.userId))
      .where(
        and(
          eq(schema.accounts.providerId, "accounts"),
          inArray(schema.accounts.accountId, [...people]),
        ),
      ),
  );
  return new Map(
    here.map(({ person, email }) => [person, email.toLowerCase()]),
  );
});

/**
 * Those who agreed and have `name` in theirs. Whoever `userId` can invite again
 * anyway comes with their address, so that nobody is offered twice.
 */
export const findPeople = Effect.fnUntraced(function* (
  userId: string,
  { name, ...policy }: { name: string } & PeoplePolicy,
) {
  const permission = yield* permissionToFind(userId);
  const service = yield* StudioPeople;
  const found = yield* service.find(permission, name);
  if (found.length === 0) return [];
  const addresses = yield* addressesOf(found.map(({ id }) => id));
  const known = new Set(
    (yield* knownPeople(userId, policy)).map(({ email }) => email),
  );
  return found.map((person) => {
    const email = addresses.get(person.id) ?? "";
    return { ...person, email: known.has(email) ? email : null };
  });
});

/** The name and address of someone who was found and picked. */
export const invitePerson = Effect.fnUntraced(function* (
  userId: string,
  person: string,
) {
  const permission = yield* permissionToFind(userId);
  const service = yield* StudioPeople;
  const { name, email } = yield* service.invite(permission, person);
  // As long as an invitation takes.
  return { name: name.trim().slice(0, 80), email: email.toLowerCase() };
});
