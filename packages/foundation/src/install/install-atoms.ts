import type { Place } from "./way";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import {
  keepAlive,
  kvs,
  make,
  runtime,
  subscriptionRef,
} from "effect/reactivity/Atom";
import { MemorySchema } from "./memory";
import { heardRef } from "./offers";
import { wayOf } from "./way";

/**
 * Kept beyond signing out, as it is about the device. It is read before it is
 * changed, so that a no is never forgotten. Where nothing can be kept, this
 * fails, and nobody is invited at every visit.
 */
export const memoryAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "studio-install",
    schema: MemorySchema,
    defaultValue: () => ({ _tag: "New" as const }),
    mode: "async",
  }),
);

const placeHere = (): Place => ({
  display: window.matchMedia("(display-mode: standalone)").matches
    ? "app"
    : "browser",
  userAgent: navigator.userAgent,
  touchPoints: navigator.maxTouchPoints,
});

const heardAtom = subscriptionRef(heardRef);

/** How the app gets installed in this browser. Only a page can read it. */
export const installWayAtom = keepAlive(
  make((get) => wayOf(get(heardAtom), placeHere())),
);
