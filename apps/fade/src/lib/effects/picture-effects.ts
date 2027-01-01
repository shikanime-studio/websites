import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { Effect } from "effect";
import { family, make } from "effect/reactivity/Atom";
import { keptPictureAtom } from "../backdrops/picture-atoms";
import { keepPicture } from "../backdrops/pictures-store";
import { editActionAtom } from "../edits/edits-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { keepStorage } from "../projects/place";
import { effectsLoaded, ownEffectsAtom } from "./own-effect-atoms";
import { withFreeId } from "./own-effects";
import { picturePolicy } from "./picture-policy";
import { nameOfFile, sourceWith, withPicture } from "./picture-source";
import { readPicture } from "./read-picture";
import { readSource, tryDrawing } from "./try-effect";
import { effectActionAtom, idsIn, keepMade } from "./write-effects";

/** Effects that put a picture of someone over their photos, without code. */

const keepFrom = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  file: File,
) {
  const { picture, blend } = yield* readPicture(file, picturePolicy);
  const id = yield* keepPicture(picture);
  // Firefox asks the user, and nothing here waits for the answer.
  yield* Effect.forkDetach(keepStorage);
  // It may have been missing until now.
  registry.refresh(keptPictureAtom(id));
  return { id, blend };
});

/** The effect of someone that edits know by this id. */
export const effectByIdAtom = family((id: string) =>
  make((get) =>
    get(ownEffectsAtom).find(({ effect }) => effect?.declaration.id === id),
  ),
);

export interface NewPictureEffect {
  readonly file: File;
  /** Whether the photo that is open gets it at once. */
  readonly isOnPhoto: boolean;
}

/** Makes an effect of a picture. */
export const addPictureEffectAtom = engineRuntime.fn(
  Effect.fnUntraced(function* (
    { file, isOnPhoto }: NewPictureEffect,
    { registry }: FnContext,
  ) {
    yield* effectsLoaded(registry);
    const { id: picture, blend } = yield* keepFrom(registry, file);
    const name = nameOfFile(file.name);
    const taken = idsIn(registry.get(ownEffectsAtom));
    const source = withFreeId(sourceWith({ name, picture, blend }), (id) =>
      taken.includes(id),
    );
    const effect = yield* readSource(source);
    yield* tryDrawing(effect);
    const key = crypto.randomUUID();
    const strength = picturePolicy.strength[blend];
    yield* keepMade(registry, { key, source, effect, shown: { strength } });
    if (isOnPhoto) {
      registry.set(editActionAtom, {
        ...{ _tag: "adjust", module: effect.declaration.id },
        ...{ param: "strength", value: strength },
      });
    }
    return { key, id: effect.declaration.id };
  }),
);

/** Puts another picture in an effect. How it goes over a photo stays. */
export const otherPictureAtom = family((key: string) =>
  engineRuntime.fn(
    Effect.fnUntraced(function* (file: File, { registry }: FnContext) {
      const { id } = yield* keepFrom(registry, file);
      registry.set(effectActionAtom, {
        ...{ _tag: "rewrite", key },
        change: (source) => withPicture(source, id),
      });
    }),
  ),
);
