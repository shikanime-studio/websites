import type { ListedEffect } from "@shikanime-studio/effects/listed";
import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { DriveEffect } from "../drive/drive-effects";
import type { OwnEffect, Trouble } from "./own-effects";
import { compileEffect, MostSource } from "@shikanime-studio/effects";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect } from "effect";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { engineRuntime } from "../photos/photo-engine";
import { pluginsOffAtom } from "../plugins/plugin-atoms";
import { plugins } from "../plugins/plugins";
import { switchPluginAtom } from "../plugins/switch-atoms";
import {
  changedEffectsAtom,
  effectsLoaded,
  ownEffectsAtom,
} from "./own-effect-atoms";
import { idIn, sourceForUpdate, withFreeId } from "./own-effects";
import { forgetOwnEffect, saveOwnEffect } from "./own-effects-store";
import { slowEffectsAtom } from "./slow-effects";

/** Adding effects, and writing them while the photo follows. */

/** The effect whose code is on screen, by its key. */
const chosenEffectAtom = keepAlive(make<string | null>(null));

export const openEffectAtom = writable(
  (get): OwnEffect | null => {
    const key = get(chosenEffectAtom);
    return get(ownEffectsAtom).find((effect) => effect.key === key) ?? null;
  },
  (ctx, key: string | null) => ctx.set(chosenEffectAtom, key),
);

export const isWritingAtom = make((get) => get(openEffectAtom) !== null);

/** What is wrong with the last text of an effect, or null when nothing is. */
export const troubleAtom = family((_key: string) =>
  keepAlive(make<Trouble | null>(null)),
);

const logFailure = (error: unknown) =>
  Effect.logError("Could not keep the effect:", error);

/** Changes one that is still there, and keeps it. */
const update = (
  registry: AtomRegistry,
  key: string,
  change: (effect: OwnEffect) => OwnEffect,
) =>
  Effect.suspend(() => {
    const before = registry.get(ownEffectsAtom);
    const old = before.find((effect) => effect.key === key);
    if (!old) return Effect.void;
    const now = change(old);
    registry.set(
      changedEffectsAtom,
      before.map((effect) => (effect === old ? now : effect)),
    );
    return Effect.catch(saveOwnEffect(now), logFailure);
  });

/** As long as the first drawing of a slow GPU may take. */
const TrialPatience = "20 seconds";

/** Makes an effect of a source, and draws a small picture with it. */
const makeEffect = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  key: string,
  source: string,
) {
  const effect = yield* Effect.mapError(
    compileEffect(source),
    ({ kind, message, line, column }): Trouble => ({
      ...{ kind, message, line, column },
    }),
  );
  const { id } = effect.declaration;
  const others = registry.get(ownEffectsAtom).filter((own) => own.key !== key);
  if (
    plugins.some((plugin) => plugin.id === id) ||
    others.some((own) => own.effect?.declaration.id === id)
  ) {
    return yield* Effect.fail<Trouble>({ kind: "taken", message: id });
  }
  const slow: Trouble = { kind: "slow", message: "" };
  const engine = yield* PhotoEngine;
  yield* engine.tryEffect(effect).pipe(
    Effect.timeoutOrElse({
      duration: TrialPatience,
      orElse: () => Effect.fail(slow),
    }),
    Effect.catchTags({
      EffectRefused: ({ message }) =>
        Effect.fail<Trouble>({ kind: "refused", message }),
      // Photos show without their edits here. The effect is as good as any.
      NoGpu: () => Effect.void,
      // The browser stops a GPU that does not answer.
      DrawFailed: () => Effect.fail(slow),
    }),
    Effect.mapError((error): Trouble =>
      "_tag" in error ? { kind: "refused", message: error.message } : error,
    ),
  );
  return effect;
});

/** Whoever is typing pauses this long now and then. */
const RestDelay = "400 millis";

/** One for each effect: a new text of it stops the work on the last one. */
export const makeEffectAtom = family((key: string) =>
  engineRuntime.fn(
    Effect.fnUntraced(function* (
      { source, isTyped }: { source: string; isTyped: boolean },
      { registry }: FnContext,
    ) {
      if (isTyped) yield* Effect.sleep(RestDelay);
      yield* makeEffect(registry, key, source).pipe(
        Effect.matchEffect({
          onFailure: (trouble) =>
            Effect.sync(() => registry.set(troubleAtom(key), trouble)),
          onSuccess: (effect) =>
            Effect.suspend(() => {
              registry.set(troubleAtom(key), null);
              const { id } = effect.declaration;
              // It is another one now, so it gets another chance.
              if (registry.get(slowEffectsAtom).includes(id)) {
                registry.set(slowEffectsAtom, { ids: [id], isSlow: false });
              }
              return update(registry, key, (own) => ({ ...own, effect }));
            }),
        }),
      );
    }),
  ),
);

export type EffectAction =
  | { readonly _tag: "add"; readonly source: string }
  | { readonly _tag: "write"; readonly key: string; readonly source: string }
  | { readonly _tag: "open"; readonly key: string }
  | { readonly _tag: "remove"; readonly key: string }
  | { readonly _tag: "install"; readonly listed: Listed }
  | { readonly _tag: "update"; readonly key: string; readonly listed: Listed }
  /** From the drive, under the same key as on the other devices. */
  | { readonly _tag: "bring"; readonly theirs: DriveEffect }
  | { readonly _tag: "take"; readonly theirs: DriveEffect }
  /** The drive had this code: what differs here is newer, or the same. */
  | { readonly _tag: "seen"; readonly key: string; readonly source: string }
  /** Makes it again, when something else than its code was in the way. */
  | { readonly _tag: "retry"; readonly key: string };

/** An effect of the marketplace. */
type Listed = Pick<ListedEffect, "id" | "source">;

const idsIn = (effects: readonly OwnEffect[]): readonly string[] => [
  ...plugins.map(({ id }) => id),
  ...effects.flatMap(({ effect }) => effect?.declaration.id ?? []),
];

/** Puts an effect with the others, switched on, and starts to make it. */
const put = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  own: OwnEffect,
) {
  const { key, source } = own;
  registry.set(changedEffectsAtom, [...registry.get(ownEffectsAtom), own]);
  registry.set(makeEffectAtom(key), { source, isTyped: false });
  const id = idIn(source);
  // One that was here before by this id may have been switched off.
  if (id !== undefined && registry.get(pluginsOffAtom).includes(id)) {
    registry.set(switchPluginAtom, { id, isOn: true });
  }
  yield* Effect.catch(saveOwnEffect(own), logFailure);
  return key;
});

/** Adds one that is new, under an id that is free. */
const add = (
  registry: AtomRegistry,
  text: string,
  origin?: OwnEffect["origin"],
) => {
  const ids = idsIn(registry.get(ownEffectsAtom));
  return put(registry, {
    key: crypto.randomUUID(),
    source: withFreeId(text, (id) => ids.includes(id)),
    addedAt: Date.now(),
    ...(origin && { origin }),
  });
};

/** Every change of the effects that people added goes through here. */
export const effectActionAtom = engineRuntime.fn(
  Effect.fnUntraced(function* (action: EffectAction, { registry }: FnContext) {
    yield* effectsLoaded(registry);
    switch (action._tag) {
      case "add": {
        const key = yield* add(
          registry,
          action.source.slice(0, MostSource + 1),
        );
        registry.set(openEffectAtom, key);
        return;
      }
      case "install": {
        const { id, source } = action.listed;
        const isHere = registry
          .get(ownEffectsAtom)
          .some(({ origin }) => origin?.id === id);
        if (!isHere) yield* add(registry, source, { id, source });
        return;
      }
      case "update": {
        const { key, listed } = action;
        const own = registry.get(ownEffectsAtom).find((one) => one.key === key);
        if (!own) return;
        const source = sourceForUpdate(own, listed.source);
        const origin = { id: listed.id, source: listed.source };
        registry.set(makeEffectAtom(key), { source, isTyped: false });
        return yield* update(registry, key, (own) => ({
          ...{ ...own, source, origin },
        }));
      }
      case "bring": {
        const { key, source, addedAt, origin } = action.theirs;
        const isHere = registry
          .get(ownEffectsAtom)
          .some((one) => one.key === key);
        if (isHere) return;
        // Its id stays, since the edits of the other device have it.
        yield* put(registry, {
          ...{ key, source, addedAt, inDrive: source },
          ...(origin && { origin }),
        });
        return;
      }
      case "take": {
        const { key, source, origin } = action.theirs;
        registry.set(makeEffectAtom(key), { source, isTyped: false });
        return yield* update(registry, key, ({ origin: _, ...own }) => ({
          ...{ ...own, source, inDrive: source },
          ...(origin && { origin }),
        }));
      }
      case "seen": {
        const { key, source } = action;
        const own = registry.get(ownEffectsAtom).find((one) => one.key === key);
        if (own?.inDrive === source) return;
        return yield* update(registry, key, (own) => ({
          ...{ ...own, inDrive: source },
        }));
      }
      case "write": {
        const { key, source } = action;
        registry.set(makeEffectAtom(key), { source, isTyped: true });
        return yield* update(registry, key, (own) => ({ ...own, source }));
      }
      case "open":
      case "retry": {
        const { key } = action;
        const own = registry.get(ownEffectsAtom).find((one) => one.key === key);
        if (!own) return;
        if (action._tag === "open") registry.set(openEffectAtom, key);
        // What is wrong with it is not kept.
        registry.set(makeEffectAtom(key), {
          ...{ source: own.source, isTyped: false },
        });
        return;
      }
      case "remove": {
        const { key } = action;
        registry.set(
          changedEffectsAtom,
          registry.get(ownEffectsAtom).filter((own) => own.key !== key),
        );
        return yield* Effect.catch(forgetOwnEffect(key), logFailure);
      }
    }
  }),
  { concurrent: true },
);
