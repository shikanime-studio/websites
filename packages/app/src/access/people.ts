import { Context, Schema } from "effect";
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiMiddleware,
} from "effect/http-api";
import { NotAuthorized } from "./not-authorized";

/**
 * People who agreed, in Accounts, to be found by their name. With
 * `accounts.people.find` an app looks for them for someone who wants to invite
 * them. Nobody else is ever in an answer, not even to say that they exist.
 */

/** Everyone is known by their id in Accounts, the `accountId` of an app. */
const PersonId = Schema.String.check(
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
  { httpApiStatus: 404 },
) {}

/** Who asks. They never find themselves. */
export class PeopleCaller extends Context.Service<
  PeopleCaller,
  { readonly person: string }
>()("@shikanime-studio/app/PeopleCaller") {}

/** Refuses an app that nobody allowed to look for people. */
export class PeopleAccess extends HttpApiMiddleware.Service<
  PeopleAccess,
  { provides: PeopleCaller }
>()("@shikanime-studio/app/PeopleAccess", { error: NotAuthorized }) {}

export class PeopleGroup extends HttpApiGroup.make("people", {
  topLevel: true,
})
  .add(
    HttpApiEndpoint.get("find", "/people", {
      query: { name: NameSearch },
      success: Schema.Array(FoundPersonSchema),
    }),
    /** Their address, for who invites them. */
    HttpApiEndpoint.get("invite", "/people/:person", {
      params: { person: PersonId },
      success: InvitedPersonSchema,
      error: NobodyFound,
    }),
  )
  .middleware(PeopleAccess) {}

export class PeopleApi extends HttpApi.make("people")
  .add(PeopleGroup)
  .prefix("/api") {}
