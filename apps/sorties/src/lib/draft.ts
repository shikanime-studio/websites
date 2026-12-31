import type { ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
import type { Writable } from "effect/reactivity/Atom";
import { SubjectSchema } from "@shikanime-studio/sdk/subjects";
import { Schema } from "effect";
import { layerMemory, layerStorage } from "effect/persistence/KeyValueStore";
import {
  family,
  keepAlive,
  kvs,
  runtime,
  withServerValue,
} from "effect/reactivity/Atom";
import { Place } from "./place/place";

/**
 * What someone has typed and not sent yet. It lives as long as the tab: a
 * refresh or another page does not lose it, and it is never left behind on a
 * computer that others use, since it holds addresses of guests.
 */
const PREFIX = "sorties:draft:";

const tabRuntime = runtime(
  typeof window === "undefined"
    ? layerMemory
    : layerStorage(() => window.sessionStorage),
);

function draftAtom<S extends Schema.ConstraintCodec<any, any>>(
  name: string,
  schema: S,
  empty: S["Type"],
): Writable<S["Type"], S["Type"]> {
  return kvs({
    runtime: tabRuntime,
    key: `${PREFIX}${name}`,
    schema,
    defaultValue: () => empty,
    // The server has no drafts, so the page starts from what it sent.
    // Released and read again soon after, it would store its default instead.
  }).pipe(
    withServerValue(() => empty),
    keepAlive,
  );
}

const Days = Schema.Struct({
  windowStartsOn: Schema.String,
  windowDays: Schema.Number,
  durationMinutes: Schema.Number,
});

export const SortieDraftSchema = Schema.Struct({
  title: Schema.String,
  /** Only what it is about has days of its own. */
  days: Schema.NullOr(Days),
  place: Schema.NullOr(Place),
  /** What it is about, in another app. Its days are on its own clock. */
  about: Schema.NullOr(
    Schema.Struct({
      ...SubjectSchema.fields,
      title: Schema.String,
      timezone: Schema.NullOr(Schema.String),
    }),
  ),
});
export type SortieDraft = typeof SortieDraftSchema.Type;

export const EMPTY_SORTIE: SortieDraft = {
  title: "",
  days: null,
  place: null,
  about: null,
};

/** Its place and its days came with it. */
export const withoutSubject = {
  about: null,
  place: null,
  days: null,
} satisfies Partial<SortieDraft>;

export const sortieDraftAtom = draftAtom(
  "sortie",
  SortieDraftSchema,
  EMPTY_SORTIE,
);

/** What a form holds. Null while it is as it was saved. */
export type Kept<A> = { readonly value: A } | null;

/** The draft of one form, for each sortie by its link. */
const formDraft = <S extends Schema.ConstraintCodec<any, any>>(
  form: string,
  value: S,
) =>
  family((sortie: string) =>
    draftAtom(
      `${form}:${sortie}`,
      Schema.NullOr(Schema.Struct({ value })),
      null,
    ),
  );

const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

const Time = Schema.String.pipe(
  Schema.refine((text): text is ISODateTimeString => TIME.test(text)),
);

/** What is typed on the page of a sortie, whichever form is open. */
export const formDrafts = {
  days: formDraft("days", Days),
  guests: formDraft(
    "guests",
    Schema.Array(Schema.Struct({ name: Schema.String, email: Schema.String })),
  ),
  notes: formDraft("notes", Schema.String),
  place: formDraft("place", Schema.NullOr(Place)),
  time: formDraft("time", Schema.NullOr(Time)),
};

/** For whoever signs out: the next person must not find them. */
export function forgetDrafts(storage: Storage): void {
  for (const key of Object.keys(storage)) {
    if (key.startsWith(PREFIX)) storage.removeItem(key);
  }
}
