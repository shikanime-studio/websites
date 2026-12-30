import { Effect } from "effect";

/** Where Fade once kept keys as plain text, those that were pasted too. */
export const oldKeysPlace = "fade-own-key";

/** Erases them. They still work at the provider, where only the person can end them. */
export const eraseOldKeys: Effect.Effect<void> = Effect.try(() =>
  globalThis.localStorage.removeItem(oldKeysPlace),
).pipe(Effect.ignore({ log: true }));
