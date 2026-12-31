import type { Graph, RenderPlugin } from "@shikanime-studio/images";
import type { Atom, FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { paramValues, pictureControlOf } from "@shikanime-studio/images";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, make, setIdleTTL } from "effect/reactivity/Atom";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { layersIn } from "../edits/edit-graph";
import {
  activeEditsAtom,
  editActionAtom,
  stackAtom,
} from "../edits/edits-atoms";
import { typeOfFile } from "../photos/fs";
import { engineRuntime } from "../photos/photo-engine";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { keepStorage } from "../projects/place";
import { PictureMissing, picturesIn } from "./pictures";
import { findPicture, keepPicture } from "./pictures-store";

/** Sharp behind a photo that fills a large screen, and small enough to keep. */
const KeptLongEdge = 4096;

/** A drawing that is under way still needs those of the one before. */
const PictureRest = "10 seconds";

/** A picture as it was kept. One that was missing is refreshed when it is back. */
export const keptPictureAtom = family((id: string) =>
  make(
    Effect.flatMap(findPicture(id), (picture) =>
      picture ? Effect.succeed(picture) : new PictureMissing({ id }),
    ),
  ),
);

/** The same, as something that a page can show. */
export const pictureUrlAtom = family((id: string) =>
  make((get) =>
    Effect.flatMap(get.result(keptPictureAtom(id)), (picture) =>
      Effect.acquireRelease(
        Effect.sync(() => URL.createObjectURL(picture)),
        (url) => Effect.sync(() => URL.revokeObjectURL(url)),
      ),
    ),
  ),
);

/** What the engine knows a picture by, for as long as something draws it. */
const openPictureAtom = family((id: string) =>
  engineRuntime
    .atom((get) =>
      Effect.gen(function* () {
        const picture = yield* get.result(keptPictureAtom(id));
        const file = new File([picture], id, { type: picture.type });
        const engine = yield* PhotoEngine;
        return (yield* engine.open({ file, mimeType: file.type })).id;
      }).pipe(
        Effect.tapError((error) =>
          Effect.logError("Could not open the picture of a backdrop:", error),
        ),
      ),
    )
    .pipe(setIdleTTL(PictureRest)),
);

/** Those of a drawing that are there by now. It is drawn again with others. */
export const readPictures = (
  read: <A>(atom: Atom<A>) => A,
  overlays: Graph,
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    picturesIn(overlays, read(pluginsAtom)).flatMap((id) => {
      const opened = AsyncResult.getOrElse(read(openPictureAtom(id)), () => "");
      return opened ? [[id, opened]] : [];
    }),
  );

/** These, which stay until the scope closes, or why one can't. */
export const openPictures = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  ids: readonly string[],
) {
  const opened = yield* Effect.forEach(
    ids,
    Effect.fnUntraced(function* (id) {
      const picture = openPictureAtom(id);
      yield* mount(registry, picture);
      return [id, yield* getResult(registry, picture)] as const;
    }),
  );
  return Object.fromEntries(opened);
});

/** The same for all that a drawing is made with. */
export const awaitPictures = (registry: AtomRegistry, overlays: Graph) =>
  openPictures(registry, picturesIn(overlays, registry.get(pluginsAtom)));

export interface ChosenPicture {
  readonly plugin: RenderPlugin;
  /** The overlay that it is for. */
  readonly layer: string;
  readonly file: File;
}

/** Keeps a photo, and draws an overlay with it. */
export const choosePictureAtom = engineRuntime.fn(
  Effect.fnUntraced(function* (
    { plugin, layer, file }: ChosenPicture,
    { registry }: FnContext,
  ) {
    const { key } = registry.get(activeEditsAtom) ?? {};
    const reader = yield* PhotoReader;
    const mimeType = yield* typeOfFile(file);
    const small = yield* reader.thumbnail({ file, mimeType }, KeptLongEdge);
    const id = yield* keepPicture(small);
    // Firefox asks the user, and nothing here waits for the answer.
    yield* Effect.forkDetach(keepStorage);
    // It may have been missing until now.
    registry.refresh(keptPictureAtom(id));
    // Someone can have gone on to another photo, which this is not for.
    if (registry.get(activeEditsAtom)?.key !== key) return;
    const overlay = layersIn(registry.get(stackAtom)).find(
      (one) => one.id === layer,
    );
    if (!overlay) return;
    registry.set(editActionAtom, {
      ...{ _tag: "patchLayer", id: layer, patch: { picture: id } },
    });
    const control = pictureControlOf(plugin);
    if (!control) return;
    const { amount, cleared = [] } = control;
    const values = paramValues(plugin, overlay.modules);
    const wanted = [
      ...(values[amount] === 0 ? [[amount, 1] as const] : []),
      // What was set since for another picture is left alone.
      ...(overlay.picture === undefined ? cleared : [])
        .map((param) => [param, plugin.params[param]!.default] as const)
        .filter(([param, value]) => values[param] !== value),
    ];
    for (const [param, value] of wanted) {
      registry.set(editActionAtom, {
        ...{ _tag: "adjust", layer, module: plugin.id },
        ...{ param, value },
      });
    }
  }),
);
