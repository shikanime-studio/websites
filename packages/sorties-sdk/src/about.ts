import type { Duration } from "effect";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { AppPath, SubjectKey } from "@shikanime-studio/sdk/subjects";
import { Context, Effect, Layer, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { usualAbout } from "./usual";

/**
 * Someone's sorties about a thing in another app, for that app to show them
 * beside it. With `sorties.about.read` an app only hears of those about its own
 * things, and only of those that the person is on.
 */

/** A sortie, as short as a line in a list. */
export const SortieLineSchema = Schema.Struct({
  title: Schema.String,
  /** Its page in Sorties. */
  path: AppPath,
  /**
   * On the clock of the place: "2027-07-08", with "T10:30" once there is a
   * time. Null until there is a date.
   */
  startsLocal: Schema.NullOr(
    Schema.String.check(
      Schema.isPattern(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2})?$/),
    ),
  ),
  place: Schema.NullOr(Schema.String),
  /** Those with an account who are on it, the reader included. */
  peopleCount: Schema.Int,
});
export type SortieLine = typeof SortieLineSchema.Type;

export const MostSorties = 10;

/** Which app asks, and for whom, by their ids in Accounts. */
export class AboutCaller extends Context.Service<
  AboutCaller,
  { readonly app: string; readonly person: string }
>()("@shikanime-studio/sorties-sdk/AboutCaller") {}

/** Refuses an app that nobody allowed to see their sorties. */
export class AboutAccess extends RpcMiddleware.Service<
  AboutAccess,
  { provides: AboutCaller }
>()("@shikanime-studio/sorties-sdk/AboutAccess", { error: NotAuthorized }) {}

/** Where Sorties answers the call below. */
export const aboutPath = "/rpc/sorties";

export class AboutRpcs extends RpcGroup.make(
  /** Those still to come first, and those without a date after them. */
  Rpc.make("about", {
    payload: { key: SubjectKey },
    success: Schema.Array(SortieLineSchema).check(
      Schema.isMaxLength(MostSorties),
    ),
  }),
).middleware(AboutAccess) {}

/** Someone's sorties about a thing of the app that asks. */
export class About extends Context.Service<
  About,
  {
    /** `token` is what Accounts gave for it, which says who asks. */
    readonly sorties: (asked: {
      readonly token: string;
      readonly key: string;
    }) => Effect.Effect<readonly SortieLine[], NotAuthorized | AppAway>;
  }
>()("@shikanime-studio/sorties-sdk/About") {}

/** Asks Sorties, which is at `site`. */
export const layer = ({
  site,
  within = usualAbout,
}: {
  readonly site: string;
  readonly within?: Duration.Input;
}) =>
  Layer.succeed(About, {
    sorties: Effect.fn("About.sorties")(({ token, key }) =>
      askApp(
        AboutRpcs,
        { url: `${site}${aboutPath}`, token, within },
        (sorties) => sorties.about({ key }),
      ).pipe(
        Effect.catchTag("RpcClientError", (cause) =>
          Effect.fail(new AppAway({ cause })),
        ),
      ),
    ),
  });
