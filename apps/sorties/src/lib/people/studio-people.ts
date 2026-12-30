import type { FoundPerson } from "@shikanime-studio/app/access/people";
import type { Permission } from "../delivery/transfert";
import type { Invitee } from "../sortie/sharing";
import { askApp } from "@shikanime-studio/app/access/ask";
import {
  NobodyFound,
  peoplePath,
  PeopleRpcs,
} from "@shikanime-studio/app/access/people";
import { and, eq, inArray } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { AccountsAway, NotConnected } from "../../rpc/contract";
import * as schema from "../../schema";
import { Database } from "../database";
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
    ) => Effect.Effect<Invitee, Refusal | NobodyFound>;
  }
>()("@shikanime-studio/sorties/StudioPeople") {}

/** Accounts at `site`, with its tokens that `tokenOf` finds. */
export const studioPeopleAt = ({
  site,
  tokenOf,
}: {
  readonly site: string;
  /** Fails when Accounts gives none, as after someone took it back. */
  readonly tokenOf: (permission: Permission) => Promise<string>;
}) => {
  const url = `${site}${peoplePath}`;
  const tokenFor = (permission: Permission) =>
    Effect.tryPromise({
      try: () => tokenOf(permission),
      catch: () => new NotConnected(),
    });

  return Layer.succeed(StudioPeople, {
    find: (permission, name) =>
      Effect.flatMap(tokenFor(permission), (token) =>
        // Someone is typing, and has the people they know meanwhile.
        askApp(PeopleRpcs, { url, token, within: "3 seconds" }, (accounts) =>
          accounts.find({ name }),
        ),
      ).pipe(
        Effect.catchTag("NotAuthorized", () => new NotConnected()),
        Effect.mapError((error) =>
          error instanceof NotConnected
            ? error
            : new AccountsAway({ cause: error }),
        ),
      ),
    invite: (permission, person) =>
      Effect.flatMap(tokenFor(permission), (token) =>
        askApp(PeopleRpcs, { url, token, within: "5 seconds" }, (accounts) =>
          accounts.invite({ person }),
        ),
      ).pipe(
        Effect.catchTag("NotAuthorized", () => new NotConnected()),
        Effect.mapError((error) =>
          error instanceof NotConnected || error instanceof NobodyFound
            ? error
            : new AccountsAway({ cause: error }),
        ),
      ),
  });
};

const permissionToFind = Effect.fnUntraced(function* (userId: string) {
  return (yield* permissionOf("people", userId)) ?? (yield* new NotConnected());
});

/** The addresses that these people of Accounts have here, by their id there. */
const addressesOf = Effect.fnUntraced(function* (people: readonly string[]) {
  const db = yield* Database;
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
  name: string,
) {
  const permission = yield* permissionToFind(userId);
  const service = yield* StudioPeople;
  const found = yield* service.find(permission, name);
  if (found.length === 0) return [];
  const addresses = yield* addressesOf(found.map(({ id }) => id));
  const known = new Set((yield* knownPeople(userId)).map(({ email }) => email));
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
