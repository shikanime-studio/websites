import { Schema } from "effect";
import { layerMemory, layerStorage } from "effect/persistence/KeyValueStore";
import {
  keepAlive,
  kvs,
  runtime,
  withServerValue,
} from "effect/reactivity/Atom";

const tabRuntime = runtime(
  typeof window === "undefined"
    ? layerMemory
    : layerStorage(() => window.sessionStorage),
);

const Keys = {
  name: "accounts:draft:name",
  handle: "accounts:draft:handle",
} as const;

/** Something typed and not saved yet, kept as long as the tab. */
const draftAtom = (key: string) =>
  kvs({
    runtime: tabRuntime,
    key,
    schema: Schema.NullOr(Schema.String),
    defaultValue: () => null,
    // The server has no drafts, so the page starts from what it sent.
    // Released and read again soon after, it would store its default instead.
  }).pipe(
    withServerValue(() => null),
    keepAlive,
  );

export const nameDraftAtom = draftAtom(Keys.name);
export const handleDraftAtom = draftAtom(Keys.handle);

/** For whoever signs out: the next person must not find it. */
export function forgetDrafts(storage: Storage): void {
  for (const key of Object.values(Keys)) storage.removeItem(key);
}
