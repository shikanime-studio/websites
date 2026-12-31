import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { OwnAccess } from "@shikanime-studio/sdk/scopes";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { ownToken } from "@shikanime-studio/sdk/own-token";
import { ownScopes } from "@shikanime-studio/sdk/scopes";
import { Context, Effect, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { BoxId, Person } from "./boxes";

/**
 * What Boites asks an app whose boxes are for more than one person. The app
 * knows who they are, and Boites only keeps the files. Such an app chooses the
 * id of a box, and Boites makes the box when one of its people first opens it.
 */

/**
 * What someone may do in a box: only look, also add files and change those that
 * they added, or change them all.
 */
export const MaySchema = Schema.Literals(["look", "add", "change"]);
export type May = typeof MaySchema.Type;

/** Whether who may do the first may do the second. */
export const isEnough = (may: May, needed: May): boolean =>
  MaySchema.literals.indexOf(may) >= MaySchema.literals.indexOf(needed);

export const BoxMemberSchema = Schema.Struct({
  /** Whose room the files take. It is the same for everyone in the box. */
  owner: Person,
  may: MaySchema,
});
export type BoxMember = typeof BoxMemberSchema.Type;

/** The most boxes in one question. */
export const MostAsked = 500;

/** Refuses who is not Boites. */
export class BoxPeopleAccess extends RpcMiddleware.Service<BoxPeopleAccess>()(
  "@shikanime-studio/boites-sdk/BoxPeopleAccess",
  { error: NotAuthorized },
) {}

/** Where an app answers the calls below. */
export const boxPeoplePath = "/rpc/boxes";

export class BoxPeopleRpcs extends RpcGroup.make(
  /** Null for who is not in it, and when there is no such box. */
  Rpc.make("memberOf", {
    payload: { box: BoxId, person: Person },
    success: Schema.NullOr(BoxMemberSchema),
  }),
  /** Which of these are of nothing any more, so that their files can go. */
  Rpc.make("gone", {
    payload: {
      boxes: Schema.Array(BoxId).check(Schema.isMaxLength(MostAsked)),
    },
    success: Schema.Array(BoxId),
  }),
).middleware(BoxPeopleAccess) {}

/** Who may open the boxes of an app. */
export class BoxPeople extends Context.Service<
  BoxPeople,
  {
    readonly memberOf: (
      box: string,
      person: string,
    ) => Effect.Effect<BoxMember | null, AppAway>;
    readonly gone: (
      boxes: readonly string[],
    ) => Effect.Effect<readonly string[], AppAway>;
  }
>()("@shikanime-studio/boites-sdk/BoxPeople") {}

/** Asks the app at `site`, in the name of Boites itself. */
export const make = ({
  accounts,
  access,
  site,
}: {
  readonly accounts: AccountsClient;
  readonly access: OwnAccess;
  readonly site: string;
}): (typeof BoxPeople)["Service"] => {
  const token = ownToken({ accounts, scope: ownScopes[access], site });
  const url = `${site}${boxPeoplePath}`;
  const ask = <A, E>(
    use: Parameters<
      typeof askApp<RpcGroup.Rpcs<typeof BoxPeopleRpcs>, A, E>
    >[2],
  ) =>
    token.get.pipe(
      Effect.flatMap((token) =>
        askApp(BoxPeopleRpcs, { url, token, within: "3 seconds" }, use),
      ),
      // The token may be one that the app no longer takes.
      Effect.tapError(() => token.forget),
      Effect.retry({
        times: 1,
        while: (error) => error instanceof NotAuthorized,
      }),
      Effect.timeout("5 seconds"),
      Effect.mapError((cause) => new AppAway({ cause })),
    );
  return {
    memberOf: Effect.fn("BoxPeople.memberOf")((box: string, person: string) =>
      ask((app) => app.memberOf({ box, person })),
    ),
    gone: Effect.fn("BoxPeople.gone")((boxes: readonly string[]) =>
      ask((app) => app.gone({ boxes })),
    ),
  };
};
