import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Schema } from "effect";
import * as Atom from "effect/reactivity/Atom";

const ViewSchema = Schema.Literals(["pictures", "list"]);
export type View = typeof ViewSchema.Type;

/** How this device shows the files of a folder. */
export const viewAtom = Atom.keepAlive(
  Atom.kvs({
    runtime: Atom.runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "boites-view",
    schema: ViewSchema,
    defaultValue: (): View => "pictures",
  }),
);
