import type { Duration } from "effect";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { SortieLineSchema } from "./about";
import { usualInvitations } from "./usual";

/**
 * What the link of a sortie says to whoever has it, for an app that shows the
 * link. Nobody has to be signed in, as the link itself opens the sortie. The
 * place and the people are left to its page.
 */

/** The end of a sortie's link. Who has it can open the sortie. */
export const SortieToken = Schema.String.check(
  Schema.isPattern(/^[a-f0-9]{24}$/, {
    message: "Expected the end of a sortie's link",
  }),
);

export const InvitationSchema = Schema.Struct({
  token: SortieToken,
  title: SortieLineSchema.fields.title,
  startsLocal: SortieLineSchema.fields.startsLocal,
  /** The place whose clock that is, such as "Europe/Paris". */
  timezone: Schema.String,
  /** When it is over, in milliseconds. Null until there is a date. */
  overAt: Schema.NullOr(Schema.Number),
});
export type Invitation = typeof InvitationSchema.Type;

/** How many can be asked for at once. */
export const MostInvitations = 50;

/** Where Sorties answers the call below. */
export const invitationsPath = "/rpc/invitations";

export class InvitationRpcs extends RpcGroup.make(
  /** Those that there are, in any order. */
  Rpc.make("read", {
    payload: {
      tokens: Schema.Array(SortieToken).check(
        Schema.isMaxLength(MostInvitations),
      ),
    },
    success: Schema.Array(InvitationSchema),
  }),
) {}

/** The page that the link opens, on the site of Sorties. */
export const invitationPath = (token: string) => `/s/${token}`;

const isToken = Schema.is(SortieToken);
const asInvitation = /^\/s\/([^/]+)\/?$/;

/** Which sortie an address opens, if it is the link of one at `site`. */
export const tokenOfLink = (
  site: string,
  address: string,
): Option.Option<string> => {
  if (!URL.canParse(address)) return Option.none();
  const { origin, pathname } = new URL(address);
  const token = asInvitation.exec(pathname)?.[1];
  return origin === site && isToken(token) ? Option.some(token) : Option.none();
};

/** Says what is behind the links of sorties. */
export class Invitations extends Context.Service<
  Invitations,
  {
    /** Those that there are, of the ones asked for. */
    readonly read: (
      tokens: readonly string[],
    ) => Effect.Effect<readonly Invitation[], AppAway>;
  }
>()("@shikanime-studio/sorties-sdk/Invitations") {}

/** Asks Sorties, which is at `site`. */
export const layer = ({
  site,
  within = usualInvitations,
}: {
  readonly site: string;
  readonly within?: Duration.Input;
}) =>
  Layer.succeed(Invitations, {
    read: Effect.fn("Invitations.read")((tokens: readonly string[]) =>
      askApp(
        InvitationRpcs,
        { url: `${site}${invitationsPath}`, within },
        (sorties) => sorties.read({ tokens }),
      ).pipe(
        Effect.catchTag("RpcClientError", (cause) =>
          Effect.fail(new AppAway({ cause })),
        ),
      ),
    ),
  });
