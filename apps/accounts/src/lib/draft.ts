import { Schema } from "effect";
import { layerMemory, layerStorage } from "effect/persistence/KeyValueStore";
import { kvs, runtime, withServerValue } from "effect/reactivity/Atom";

const tabRuntime = runtime(
  typeof window === "undefined"
    ? layerMemory
    : layerStorage(() => window.sessionStorage),
);

const NAME_KEY = "accounts:draft:name";

/** A display name typed and not saved yet, kept as long as the tab. */
export const nameDraftAtom = kvs({
  runtime: tabRuntime,
  key: NAME_KEY,
  schema: Schema.NullOr(Schema.String),
  defaultValue: () => null,
  // The server has no drafts, so the page starts from what it sent.
}).pipe(withServerValue(() => null));

/** For whoever signs out: the next person must not find it. */
export function forgetDrafts(storage: Storage): void {
  storage.removeItem(NAME_KEY);
}
