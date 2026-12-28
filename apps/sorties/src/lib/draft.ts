import type { Writable } from "effect/reactivity/Atom";
import { Schema } from "effect";
import { layerMemory, layerStorage } from "effect/persistence/KeyValueStore";
import { keepAlive, kvs, runtime, withServerValue } from "effect/reactivity/Atom";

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
  }).pipe(withServerValue(() => empty), keepAlive);
}

export const SortieDraftSchema = Schema.Struct({
  kind: Schema.Literals(["shoot", "outing"]),
  title: Schema.String,
  description: Schema.String,
  knowsDate: Schema.Boolean,
  date: Schema.NullOr(Schema.String),
  /** Null until it is changed: the days to start from move with today. */
  days: Schema.NullOr(
    Schema.Struct({
      windowStart: Schema.String,
      windowDays: Schema.Number,
      durationMinutes: Schema.Number,
    }),
  ),
  location: Schema.Struct({
    text: Schema.String,
    place: Schema.NullOr(
      Schema.Struct({
        label: Schema.String,
        lat: Schema.NullOr(Schema.Number),
        lon: Schema.NullOr(Schema.Number),
        placeId: Schema.optionalKey(Schema.String),
      }),
    ),
  }),
  /** The convention of Reiya that it goes to. Its days are on its own clock. */
  convention: Schema.NullOr(
    Schema.Struct({
      slug: Schema.String,
      name: Schema.String,
      timezone: Schema.NullOr(Schema.String),
    }),
  ),
  guests: Schema.String,
  /** Asked from their page, instead of by their address. */
  photographer: Schema.NullOr(
    Schema.Struct({ handle: Schema.String, name: Schema.String }),
  ),
  photographerEmail: Schema.String,
  characters: Schema.Array(
    Schema.Struct({ name: Schema.String, series: Schema.String }),
  ),
  cast: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      role: Schema.Literals(["photographer", "cosplayer", "assistant"]),
      name: Schema.String,
    }),
  ),
});
export type SortieDraft = typeof SortieDraftSchema.Type;

export const EMPTY_SORTIE: SortieDraft = {
  kind: "outing",
  title: "",
  description: "",
  knowsDate: false,
  date: null,
  days: null,
  location: { text: "", place: null },
  convention: null,
  guests: "",
  photographer: null,
  photographerEmail: "",
  characters: [],
  cast: [],
};

export const sortieDraftAtom = draftAtom("sortie", SortieDraftSchema, EMPTY_SORTIE);

export const ProfileDraftSchema = Schema.Struct({
  slug: Schema.String,
  headline: Schema.String,
  bio: Schema.String,
  location: Schema.String,
  instagram: Schema.String,
  acceptRequests: Schema.Boolean,
  links: Schema.Array(
    Schema.Struct({ label: Schema.String, url: Schema.String }),
  ),
});
export type ProfileDraft = typeof ProfileDraftSchema.Type;

export const EMPTY_PROFILE: ProfileDraft = {
  slug: "",
  headline: "",
  bio: "",
  location: "",
  instagram: "",
  acceptRequests: true,
  links: [],
};

/** Null while the profile is as it was saved. */
export const profileDraftAtom = draftAtom(
  "profile",
  Schema.NullOr(ProfileDraftSchema),
  null,
);

/** For whoever signs out: the next person must not find them. */
export function forgetDrafts(storage: Storage): void {
  for (const key of Object.keys(storage)) {
    if (key.startsWith(PREFIX)) storage.removeItem(key);
  }
}
