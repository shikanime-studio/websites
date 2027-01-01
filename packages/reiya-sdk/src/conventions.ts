import type { Duration } from "effect";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { Coordinates, Day } from "@shikanime-studio/std";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { usualPatience } from "./usual";

/**
 * The conventions that Reiya knows, for the other apps. Reiya owns the days, the
 * booths and the merch: an app keeps the slug, and asks again.
 */

/** The name of a convention in addresses: "japan-expo-paris-2027". */
export const ConventionSlug = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  Schema.isMaxLength(100),
);

/** What an address asks for, when it is a slug. */
export const readSlug = Schema.decodeUnknownOption(ConventionSlug);

const WEB = /^https?:$/;

/** An address of the web, as it is kept. */
export const WebAddress = Schema.String.check(
  Schema.makeFilter(
    (text) =>
      (URL.canParse(text) && WEB.test(new URL(text).protocol)) ||
      "Expected an address of the web",
  ),
);

/** A convention, as far as other apps show it. */
export const Convention = Schema.Struct({
  slug: ConventionSlug,
  name: Schema.String,
  /**
   * The first and the last day it is open, where the convention is. Null until
   * they are known.
   */
  days: Schema.NullOr(Schema.Struct({ from: Day.Text, to: Day.Text })),
  /** Null when it is online. */
  place: Schema.NullOr(Schema.String),
  timezone: Schema.NullOr(Schema.String),
  point: Schema.NullOr(
    Schema.Struct({
      lat: Coordinates.Latitude,
      lng: Coordinates.Longitude,
    }),
  ),
  booths: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      itemCount: Schema.Number,
    }),
  ),
  merch: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      title: Schema.String,
      images: Schema.Array(Schema.Struct({ src: WebAddress })),
    }),
  ),
});
export type Convention = typeof Convention.Type;

/** What any app may ask Reiya about conventions. It is public. */
export class ConventionRpcs extends RpcGroup.make(
  /** Null when there is none with this name. */
  Rpc.make("getConvention", {
    payload: Schema.Struct({ slug: ConventionSlug }),
    success: Schema.NullOr(Convention),
  }),
) {}

/** Finds a convention that Reiya knows. */
export class Conventions extends Context.Service<
  Conventions,
  {
    readonly find: (
      slug: string,
    ) => Effect.Effect<Option.Option<Convention>, AppAway>;
  }
>()("@shikanime-studio/reiya-sdk/Conventions") {}

/** Asks Reiya, which is at `site`. */
export const layer = ({
  site,
  within = usualPatience,
}: {
  readonly site: string;
  readonly within?: Duration.Input;
}) =>
  Layer.succeed(Conventions, {
    find: Effect.fn("Conventions.find")((slug: string) =>
      askApp(ConventionRpcs, { url: `${site}/rpc`, within }, (reiya) =>
        reiya.getConvention({ slug }),
      ).pipe(
        Effect.map(Option.fromNullOr),
        Effect.catchTag("RpcClientError", (cause) =>
          Effect.fail(new AppAway({ cause })),
        ),
      ),
    ),
  });
