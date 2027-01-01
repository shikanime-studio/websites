import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Schema } from "effect";
import { keepAlive, kvs, make, runtime } from "effect/reactivity/Atom";

/**
 * What the programs and the tabs of one person share on a computer. It stands in
 * until Accounts gives it to whoever is signed in.
 */

const storedAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "studio-local-key",
    schema: Schema.String,
    defaultValue: () => "",
  }),
);

/** Null when nobody is signed in. */
export const localKeyAtom = make((get) => get(storedAtom) || null);
