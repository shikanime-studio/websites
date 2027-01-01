import type { Duration } from "effect";
import { Coordinates, Day } from "@shikanime-studio/std";
import { Context, DateTime, Effect, Layer, Option, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { AppAway, askApp } from "./ask";
import { usualCardWait } from "./usual";

/**
 * What a sortie can be about, in another app: a convention of Reiya. Sorties
 * keeps which app and the key there, and asks that app for a card each time it
 * shows one. It knows nothing else of it, so another app joins by its name
 * in `SubjectAppSchema` and an answer at `subjectsPath`.
 */

/** The apps that give cards, by their id in Accounts. */
export const SubjectAppSchema = Schema.Literals(["reiya"]);
export type SubjectApp = typeof SubjectAppSchema.Type;

/** What people call them. */
export const subjectApps = {
  reiya: "Reiya",
} as const satisfies Record<SubjectApp, string>;

/** What the app calls it in its addresses: "japan-expo-paris-2027". */
export const SubjectKey = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  Schema.isMaxLength(100),
);

export const SubjectSchema = Schema.Struct({
  app: SubjectAppSchema,
  key: SubjectKey,
});
export type Subject = typeof SubjectSchema.Type;

const SubjectText = Schema.TemplateLiteralParser([
  SubjectAppSchema,
  ":",
  SubjectKey,
]);
const decodeText = Schema.decodeUnknownOption(SubjectText);

/** As an address has it: "reiya:japan-expo-paris-2027". */
export const subjectText = ({ app, key }: Subject): string => `${app}:${key}`;

/** What an address names, or nothing. */
export const readSubject = (value: unknown): Subject | null =>
  Option.match(decodeText(value), {
    onNone: () => null,
    onSome: ([app, , key]) => ({ app, key }),
  });

/** A name that a calendar understands: "Europe/Paris". */
export const Timezone = Schema.String.check(
  Schema.makeFilter(
    (text) =>
      Option.isSome(DateTime.zoneMakeNamed(text)) || "Expected a time zone",
  ),
);

/** A path of the app itself, so that a card never leads to somewhere else. */
export const AppPath = Schema.String.check(
  Schema.isPattern(/^\/(?![/\\])[\w\-./~%?=&]*$/),
);

const WEB = /^https?:$/;

const PictureAddress = Schema.String.check(
  Schema.makeFilter(
    (text) =>
      (URL.canParse(text) && WEB.test(new URL(text).protocol)) ||
      "Expected an address of the web",
  ),
);

export const MostFacts = 5;
export const MostPictures = 6;

/** What an app says of one of its things, in the language of the reader. */
export const SubjectCardSchema = Schema.Struct({
  /** What kind of thing it is: "Convention". */
  kind: Schema.String,
  title: Schema.String,
  /** Its page in the app. */
  path: AppPath,
  /** The first and the last day it can be gone to. Null if it has none yet. */
  days: Schema.NullOr(Schema.Struct({ from: Day.Text, to: Day.Text })),
  timezone: Schema.NullOr(Timezone),
  place: Schema.NullOr(Schema.String),
  point: Schema.NullOr(
    Schema.Struct({
      lat: Coordinates.Latitude,
      lng: Coordinates.Longitude,
    }),
  ),
  /** Sentences on their own: "No booths announced yet". */
  notes: Schema.Array(Schema.String),
  facts: Schema.Array(
    Schema.Struct({ label: Schema.String, value: Schema.String }),
  ).check(Schema.isMaxLength(MostFacts)),
  pictures: Schema.NullOr(
    Schema.Struct({
      /** What they are pictures of: "Merch there". */
      label: Schema.String,
      items: Schema.Array(
        Schema.Struct({
          title: Schema.String,
          image: Schema.NullOr(PictureAddress),
        }),
      ).check(Schema.isMaxLength(MostPictures)),
    }),
  ),
});
export type SubjectCard = typeof SubjectCardSchema.Type;

/** Where every app of `subjectApps` answers the call below. */
export const subjectsPath = "/rpc/subjects";

/** Public: it says what anyone can read on the page of the thing. */
export class SubjectRpcs extends RpcGroup.make(
  Rpc.make("card", {
    payload: {
      key: SubjectKey,
      /** One of the studio's. The app falls back to English for another. */
      language: Schema.String.check(Schema.isMaxLength(35)),
    },
    /** Null when the app has none by this key. */
    success: Schema.NullOr(SubjectCardSchema),
  }),
) {}

/** Asks the apps for the cards of what they have. */
export class Subjects extends Context.Service<
  Subjects,
  {
    /** None when the app has nothing by this key. */
    readonly card: (
      subject: Subject,
      language: string,
    ) => Effect.Effect<Option.Option<SubjectCard>, AppAway>;
  }
>()("@shikanime-studio/sdk/Subjects") {}

/** Asks each app at its site. */
export const layer = (
  sites: Readonly<Record<SubjectApp, string>>,
  { within = usualCardWait }: { readonly within?: Duration.Input } = {},
) =>
  Layer.succeed(Subjects, {
    card: Effect.fn("Subjects.card")(
      ({ app, key }: Subject, language: string) =>
        askApp(
          SubjectRpcs,
          { url: `${sites[app]}${subjectsPath}`, within },
          (asked) => asked.card({ key, language }),
        ).pipe(
          Effect.map(Option.fromNullOr),
          Effect.catchTag("RpcClientError", (cause) =>
            Effect.fail(new AppAway({ cause })),
          ),
        ),
    ),
  });
