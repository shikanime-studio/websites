import type { OwnEffect } from "./own-effects";
import { Effect, Option } from "effect";
import { makeDatabase } from "../database";
import { ownEffectFrom } from "./own-effects";

/** Where the effects that people added are kept: one record each. */

const { ask } = makeDatabase("fade-effects", ["effects"]);

const isKept = typeof indexedDB !== "undefined";

/** All of them, with the first that was added first. */
export const listOwnEffects = Effect.gen(function* () {
  if (!isKept) return [];
  const kept = yield* ask("effects", "readonly", (store) => store.getAll());
  const records = Array.isArray(kept) ? kept : [];
  const effects = records.flatMap((record: unknown) =>
    Option.toArray(ownEffectFrom(record)),
  );
  const unread = records.length - effects.length;
  if (unread > 0) {
    yield* Effect.logWarning(`${unread} effects could not be read`);
  }
  return effects.sort((a, b) => a.addedAt - b.addedAt);
});

export const saveOwnEffect = (effect: OwnEffect) =>
  ask("effects", "readwrite", (store) => store.put(effect, effect.key));

export const forgetOwnEffect = (key: string) =>
  ask("effects", "readwrite", (store) => store.delete(key));
