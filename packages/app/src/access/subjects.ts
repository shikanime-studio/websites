import { Option, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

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

const isDay = (text: string): boolean => {
  const date = new Date(`${text}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
  );
};

/** "2027-07-08" */
const Day = Schema.String.check(
  Schema.makeFilter((text) => isDay(text) || "Expected a day"),
);

const Timezone = Schema.String.check(
  Schema.makeFilter((text) => {
    try {
      return new Intl.DateTimeFormat("en", { timeZone: text }) && true;
    } catch {
      return "Expected a time zone";
    }
  }),
);

/** A path of the app itself, so that a card never leads to somewhere else. */
const Path = Schema.String.check(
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
  path: Path,
  /** The first and the last day it can be gone to. Null if it has none yet. */
  days: Schema.NullOr(Schema.Struct({ from: Day, to: Day })),
  timezone: Schema.NullOr(Timezone),
  place: Schema.NullOr(Schema.String),
  point: Schema.NullOr(
    Schema.Struct({
      lat: Schema.Finite.check(Schema.isBetween({ minimum: -90, maximum: 90 })),
      lng: Schema.Finite.check(
        Schema.isBetween({ minimum: -180, maximum: 180 }),
      ),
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
