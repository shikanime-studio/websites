import type { SortieDraft } from "../draft";
import { Context, Effect, Layer, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { Rpc, RpcClient, RpcGroup, RpcSerialization } from "effect/rpc";
import { MAX_WINDOW_DAYS } from "../planner/planner";
import { dateRange, isDate } from "../planner/zone";

/**
 * A convention, as Reiya tells of it. Reiya owns the days, the booths and the
 * merch: a sortie keeps the convention's name in addresses, and asks again.
 */

const DayText = Schema.String.check(
  Schema.makeFilter((text) => isDate(text) || "Expected a date"),
);

const WEB = /^https?:$/;

const WebAddress = Schema.String.check(
  Schema.makeFilter(
    (text) =>
      (URL.canParse(text) && WEB.test(new URL(text).protocol)) ||
      "Expected an address of the web",
  ),
);

/** "japan-expo-paris-2027" */
export const ConventionSlug = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  Schema.isMaxLength(100),
);
const isSlug = Schema.is(ConventionSlug);

/** What an address asks for, or nothing. */
export const readSlug = (value: unknown): string | null =>
  isSlug(value) ? value : null;

export const Convention = Schema.Struct({
  slug: ConventionSlug,
  name: Schema.String,
  /** The first and the last day it is open. Null until they are known. */
  days: Schema.NullOr(Schema.Struct({ from: DayText, to: DayText })),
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
      id: Schema.Number,
      name: Schema.String,
      itemCount: Schema.Number,
    }),
  ),
  merch: Schema.Array(
    Schema.Struct({
      id: Schema.Union([Schema.String, Schema.Number]),
      title: Schema.String,
      images: Schema.Array(Schema.Struct({ src: WebAddress })),
    }),
  ),
});
export type ConventionType = (typeof Convention)["Type"];

/** Reiya did not answer, or not with a convention. */
export class ReiyaUnavailable extends Schema.TaggedError<ReiyaUnavailable>()(
  "ReiyaUnavailable",
  { cause: Schema.Defect() },
) {}

export class Conventions extends Context.Service<
  Conventions,
  {
    /** Null when Reiya knows none by this name. */
    readonly find: (
      slug: string,
    ) => Effect.Effect<ConventionType | null, ReiyaUnavailable>;
  }
>()("@shikanime-studio/sorties/Conventions") {}

/** The one request of Reiya that Sorties makes. It is public. */
const reiya = RpcGroup.make(
  Rpc.make("getConvention", {
    payload: Schema.Struct({ slug: ConventionSlug }),
    success: Schema.NullOr(Convention),
  }),
);

export const reiyaConventions = (site: string) =>
  Layer.succeed(Conventions, {
    find: (slug) =>
      RpcClient.make(reiya).pipe(
        Effect.flatMap((client) => client.getConvention({ slug })),
        Effect.scoped,
        Effect.provide(
          RpcClient.layerProtocolHttp({ url: `${site}/rpc` }).pipe(
            Layer.provide([FetchHttpClient.layer, RpcSerialization.layerJson]),
          ),
        ),
        Effect.timeout("10 seconds"),
        // What does not fit the schema comes as a defect.
        Effect.catchCause((cause) => new ReiyaUnavailable({ cause })),
      ),
  });

/** Long enough to walk around, and still found in a busy day. */
const VISIT_MINUTES = 240;

/** The days left to go there, from today on. */
export function daysLeft(
  { days }: Pick<ConventionType, "days">,
  today: string,
): SortieDraft["days"] {
  if (days === null || days.to < today) return null;
  const windowStart = days.from < today ? today : days.from;
  const windowDays = dateRange(windowStart, MAX_WINDOW_DAYS).filter(
    (day) => day <= days.to,
  ).length;
  return { windowStart, windowDays, durationMinutes: VISIT_MINUTES };
}

export const isOver = (
  { days }: Pick<ConventionType, "days">,
  today: string,
): boolean => days !== null && days.to < today;

/** What a convention says of a sortie to it. The rest stays as it was typed. */
export function draftFor(
  convention: ConventionType,
  today: string,
): Partial<SortieDraft> {
  const { slug, name, place, point, timezone } = convention;
  return {
    kind: "outing",
    title: name.slice(0, 120),
    knowsDate: false,
    date: null,
    days: daysLeft(convention, today),
    location: place
      ? {
          text: place,
          place: { label: place, lat: point?.lat ?? null, lon: point?.lng ?? null },
        }
      : { text: "", place: null },
    convention: { slug, name, timezone },
  };
}
