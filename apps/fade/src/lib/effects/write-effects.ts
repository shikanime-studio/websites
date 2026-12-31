import type { ListedEffect } from "@shikanime-studio/effects/listed";
import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { DriveEffect } from "../drive/drive-effects";
import type { OwnEffect, Trouble } from "./own-effects";
import { MostSource } from "@shikanime-studio/effects";
import { Effect } from "effect";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { engineRuntime } from "../photos/photo-engine";
import { pluginsOffAtom } from "../plugins/off-atoms";
import { plugins } from "../plugins/plugins";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { keepPictures } from "./bring-pictures";
import {
  changedEffectsAtom,
  effectsLoaded,
  ownEffectsAtom,
} from "./own-effect-atoms";
import { idIn, sourceForUpdate, withFreeId } from "./own-effects";
import { forgetOwnEffect, saveOwnEffect } from "./own-effects-store";
import { slowEffectsAtom } from "./slow-effects";
import { readSource, tryDrawing } from "./try-effect";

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

/** Makes an effect of a source, and draws a small picture with it. */
const makeEffect = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  key: string,
  source: string,
) {
  const effect = yield* readSource(source);
  const { id } = effect.declaration;
  const others = registry.get(ownEffectsAtom).filter((own) => own.key !== key);
  if (
    plugins.some((plugin) => plugin.id === id) ||
    others.some((own) => own.effect?.declaration.id === id)
  ) {
    return yield* Effect.fail<Trouble>({ kind: "taken", message: id });
  }
  yield* tryDrawing(effect);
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

/** An effect that draws, and where its sliders show what it does. */
type Made = Pick<OwnEffect, "key" | "source"> &
  Required<Pick<OwnEffect, "effect" | "shown">>;

export type EffectAction =
  | { readonly _tag: "add"; readonly source: string }
  | { readonly _tag: "write"; readonly key: string; readonly source: string }
  /** Changes a part of its code, whatever that is by now. */
  | {
      readonly _tag: "rewrite";
      readonly key: string;
      readonly change: (source: string) => string;
    }
  | { readonly _tag: "open"; readonly key: string }
  | { readonly _tag: "remove"; readonly key: string }
  /** What an ask made: in place of the one with this key, or as a new one. */
  | ({ readonly _tag: "keep" } & Made)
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

export const idsIn = (effects: readonly OwnEffect[]): readonly string[] => [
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

const ownBy = (registry: AtomRegistry, key: string) =>
  registry.get(ownEffectsAtom).find((own) => own.key === key);

/** Makes an effect of the marketplace one of theirs, if it is not yet. */
const install = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  { id, source }: Listed,
) {
  const isHere = registry
    .get(ownEffectsAtom)
    .some(({ origin }) => origin?.id === id);
  if (!isHere) yield* add(registry, source, { id, source });
});

const updateFrom = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  key: string,
  listed: Listed,
) {
  const own = ownBy(registry, key);
  if (!own) return;
  const source = sourceForUpdate(own, listed.source);
  const origin = { id: listed.id, source: listed.source };
  registry.set(makeEffectAtom(key), { source, isTyped: false });
  yield* update(registry, key, (own) => ({ ...own, source, origin }));
});

const bring = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  { key, source, addedAt, origin, pictures }: DriveEffect,
) {
  if (ownBy(registry, key)) return;
  yield* Effect.catch(keepPictures(pictures), logFailure);
  // Its id stays, since the edits of the other device have it.
  yield* put(registry, {
    ...{ key, source, addedAt, inDrive: source },
    ...(origin && { origin }),
  });
});

const take = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  { key, source, origin, pictures }: DriveEffect,
) {
  yield* Effect.catch(keepPictures(pictures), logFailure);
  registry.set(makeEffectAtom(key), { source, isTyped: false });
  yield* update(registry, key, ({ origin: _, ...own }) => ({
    ...{ ...own, source, inDrive: source },
    ...(origin && { origin }),
  }));
});

/** Keeps one that was made already, in place of the one with its key if any. */
export const keepMade = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  made: Made,
) {
  const { key, source } = made;
  if (!ownBy(registry, key)) {
    yield* put(registry, { ...made, addedAt: Date.now() });
    return;
  }
  registry.set(makeEffectAtom(key), { source, isTyped: false });
  yield* update(registry, key, (own) => ({ ...own, ...made }));
});

const write = (
  registry: AtomRegistry,
  { key, source }: Pick<OwnEffect, "key" | "source">,
  isTyped: boolean,
) =>
  Effect.suspend(() => {
    registry.set(makeEffectAtom(key), { source, isTyped });
    return update(registry, key, (own) => ({ ...own, source }));
  });

/** What is wrong with an effect is not kept, so it is made again. */
function makeAgain(registry: AtomRegistry, key: string, isToOpen: boolean) {
  const own = ownBy(registry, key);
  if (!own) return;
  if (isToOpen) registry.set(openEffectAtom, key);
  registry.set(makeEffectAtom(key), { source: own.source, isTyped: false });
}

const remove = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  key: string,
) {
  registry.set(
    changedEffectsAtom,
    registry.get(ownEffectsAtom).filter((own) => own.key !== key),
  );
  yield* Effect.catch(forgetOwnEffect(key), logFailure);
});

/** Every change of the effects that people added goes through here. */
export const effectActionAtom = engineRuntime.fn(
  Effect.fnUntraced(function* (action: EffectAction, { registry }: FnContext) {
    yield* effectsLoaded(registry);
    switch (action._tag) {
      case "add": {
        const source = action.source.slice(0, MostSource + 1);
        registry.set(openEffectAtom, yield* add(registry, source));
        return;
      }
      case "keep":
        return yield* keepMade(registry, {
          ...{ key: action.key, source: action.source },
          ...{ effect: action.effect, shown: action.shown },
        });
      case "install":
        return yield* install(registry, action.listed);
      case "update":
        return yield* updateFrom(registry, action.key, action.listed);
      case "bring":
        return yield* bring(registry, action.theirs);
      case "take":
        return yield* take(registry, action.theirs);
      case "seen": {
        const { key, source } = action;
        if (ownBy(registry, key)?.inDrive === source) return;
        return yield* update(registry, key, (own) => ({
          ...{ ...own, inDrive: source },
        }));
      }
      case "write":
        return yield* write(registry, action, true);
      case "rewrite": {
        const { key, change } = action;
        const own = ownBy(registry, key);
        if (!own) return;
        const source = change(own.source);
        return yield* write(registry, { key, source }, false);
      }
      case "open":
      case "retry":
        makeAgain(registry, action.key, action._tag === "open");
        return;
      case "remove":
        return yield* remove(registry, action.key);
    }
  }),
  { concurrent: true },
);
