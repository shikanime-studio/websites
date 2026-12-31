import type { PeoplePatience } from "./usual";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { Context, Effect, Layer, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { usualPeople } from "./usual";

/**
 * People who agreed, in Accounts, to be found by their name. With
 * `accounts.people.find` an app looks for them for someone who wants to invite
 * them. Nobody else is ever in an answer, not even to say that they exist.
 */

/** Everyone is known by their id in Accounts, the `accountId` of an app. */
export const PersonId = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(128),
);

/** The fewest letters to look for. Many Japanese names have no more. */
export const FewestLetters = 2;

export const NameSearch = Schema.Trim.check(
  Schema.isMinLength(FewestLetters),
  Schema.isMaxLength(80),
);

/** Without their address: it is for who invites them, not for who looks. */
export const FoundPersonSchema = Schema.Struct({
  id: PersonId,
  name: Schema.String,
  image: Schema.NullOr(Schema.String),
});
export type FoundPerson = typeof FoundPersonSchema.Type;

/** What an invitation needs. */
export const InvitedPersonSchema = Schema.Struct({
  name: Schema.String,
  email: Schema.String,
});
export type InvitedPerson = typeof InvitedPersonSchema.Type;

/** There is none, or they did not agree to be found. */
export class NobodyFound extends Schema.TaggedError<NobodyFound>()(
  "NobodyFound",
  {},
) {}

/** Who asks. They never find themselves. */
export class PeopleCaller extends Context.Service<
  PeopleCaller,
  { readonly person: string }
>()("@shikanime-studio/accounts-sdk/PeopleCaller") {}

/** Refuses an app that nobody allowed to look for people. */
export class PeopleAccess extends RpcMiddleware.Service<
  PeopleAccess,
  { provides: PeopleCaller }
>()("@shikanime-studio/accounts-sdk/PeopleAccess", { error: NotAuthorized }) {}

/** Where Accounts answers the calls below. */
export const peoplePath = "/rpc/people";

export class PeopleRpcs extends RpcGroup.make(
  Rpc.make("find", {
    payload: { name: NameSearch },
    success: Schema.Array(FoundPersonSchema),
  }),
  /** Their address, for who invites them. */
  Rpc.make("invite", {
    payload: { person: PersonId },
    success: InvitedPersonSchema,
    error: NobodyFound,
  }),
).middleware(PeopleAccess) {}

/** Who asks, and the token that Accounts gave for it. */
interface Asking {
  readonly token: string;
}

/** Finds people, for someone who allowed it. */
export class People extends Context.Service<
  People,
  {
    readonly find: (
      asked: Asking & { readonly name: string },
    ) => Effect.Effect<readonly FoundPerson[], NotAuthorized | AppAway>;
    readonly invite: (
      asked: Asking & { readonly person: string },
    ) => Effect.Effect<InvitedPerson, NobodyFound | NotAuthorized | AppAway>;
  }
>()("@shikanime-studio/accounts-sdk/People") {}

/** Asks Accounts, which is at `site`. */
export const layer = ({
  site,
  patience = usualPeople,
}: {
  readonly site: string;
  readonly patience?: PeoplePatience;
}) => {
  const url = `${site}${peoplePath}`;
  return Layer.succeed(People, {
    find: Effect.fn("People.find")(({ token, name }) =>
      askApp(PeopleRpcs, { url, token, within: patience.find }, (accounts) =>
        accounts.find({ name }),
      ).pipe(
        Effect.catchTag("RpcClientError", (cause) =>
          Effect.fail(new AppAway({ cause })),
        ),
      ),
    ),
    invite: Effect.fn("People.invite")(({ token, person }) =>
      askApp(PeopleRpcs, { url, token, within: patience.invite }, (accounts) =>
        accounts.invite({ person }),
      ).pipe(
        Effect.catchTag("RpcClientError", (cause) =>
          Effect.fail(new AppAway({ cause })),
        ),
      ),
    ),
  });
};
