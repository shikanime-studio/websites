import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/**
 * The conventions that Reiya knows, for the other apps. Reiya owns the days, the
 * booths and the merch: an app keeps the slug, and asks again.
 */

const FOUR_DIGIT_YEAR = /^\d{4}-/;

/** The day of a written moment, or null when it holds none. */
export function readDay(text: string): string | null {
  const moment = new Date(text);
  if (Number.isNaN(moment.getTime())) return null;
  const written = moment.toISOString();
  return FOUR_DIGIT_YEAR.test(written) ? written.slice(0, 10) : null;
}

/** "2027-07-08": a day where the convention is, whatever the reader's zone. */
export const Day = Schema.String.check(
  Schema.makeFilter((text) => readDay(text) === text || "Expected a day"),
);

/** The name of a convention in addresses: "japan-expo-paris-2027". */
export const ConventionSlug = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  Schema.isMaxLength(100),
);

/** What an address asks for, when it is a slug. */
export const readSlug = Schema.decodeUnknownOption(ConventionSlug);

const WEB = /^https?:$/;

const WebAddress = Schema.String.check(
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
  /** The first and the last day it is open. Null until they are known. */
  days: Schema.NullOr(Schema.Struct({ from: Day, to: Day })),
  /** Null when it is online. */
  place: Schema.NullOr(Schema.String),
  timezone: Schema.NullOr(Schema.String),
  point: Schema.NullOr(
    Schema.Struct({
      lat: Schema.Finite.check(Schema.isBetween({ minimum: -90, maximum: 90 })),
      lng: Schema.Finite.check(
        Schema.isBetween({ minimum: -180, maximum: 180 }),
      ),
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
export const layer = ({ site }: { readonly site: string }) =>
  Layer.succeed(Conventions, {
    find: Effect.fn("Conventions.find")((slug: string) =>
      askApp(
        ConventionRpcs,
        { url: `${site}/rpc`, within: "10 seconds" },
        (reiya) => reiya.getConvention({ slug }),
      ).pipe(
        Effect.map(Option.fromNullOr),
        Effect.catchTag("RpcClientError", (cause) =>
          Effect.fail(new AppAway({ cause })),
        ),
      ),
    ),
  });
