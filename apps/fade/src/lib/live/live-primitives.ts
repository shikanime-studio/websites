import type { Primitives as Given } from "@shikanime-studio/modules";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { EditsStore } from "../edits/edits-store";
import type { FileItem } from "../photos/fs";
import { cameraOf } from "@shikanime-studio/images";
import { Primitives } from "@shikanime-studio/modules";
import { Effect, Record } from "effect";
import { getResult } from "effect/reactivity/AtomRegistry";
import { editingAnswers } from "../assistant/assistant-edits";
import { editsOf, idOf, versionedEditsOf } from "../assistant/assistant-photos";
import { PAGE_POLICY } from "../config";
import { drawnGraph } from "../edits/edit-graph";
import { globalLayer, GlobalLayerId, shownVersion } from "../edits/edits";
import { editsKeyOf } from "../photos/fs";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { exifAtom, openPhotoAtom } from "../photos/photo-atoms";
import { ratingAtom } from "../ratings/ratings-atoms";
import { keptByAtom } from "./live-modules";

/**
 * What Fade does for a module. Each is about the photo on screen at that time.
 * None of them asks the person: the gate does that before.
 */

const { edge, longestText, within } = PAGE_POLICY.live;

const notDone = (message: string) => new Primitives.NotDone({ message });
const because = (message: string) => () => notDone(message);

const photoIn = (registry: AtomRegistry) =>
  Effect.suspend(() => {
    const item = registry.get(selectedItemAtom);
    return item?.mimeType?.startsWith("image/")
      ? Effect.succeed(item)
      : Effect.fail(notDone("No photo is open"));
  });

const pixelsOf = (bitmap: ImageBitmap): Given.Pixels => {
  const { width, height } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = context.getImageData(0, 0, width, height);
  return { width, height, data };
};

const look = Effect.fnUntraced(
  function* (registry: AtomRegistry) {
    const item = yield* photoIn(registry);
    const edits = yield* editsOf(registry, item);
    const { photo } = yield* getResult(registry, openPhotoAtom(item));
    const { bitmap } = yield* photo.render({
      overlays: drawnGraph(edits?.draft ?? [globalLayer]),
      options: { longEdge: edge },
    });
    return pixelsOf(bitmap);
  },
  Effect.mapError(because("The photo could not be drawn")),
);

const starsOf = (registry: AtomRegistry, item: FileItem) =>
  Effect.map(editsKeyOf(item), (key) => registry.get(ratingAtom(key)).stars);

const know = Effect.fnUntraced(
  function* (registry: AtomRegistry) {
    const item = yield* photoIn(registry);
    const { takenAt } = cameraOf(yield* getResult(registry, exifAtom(item)));
    return {
      name: item.name,
      stars: yield* starsOf(registry, item),
      ...(takenAt !== undefined && { takenAt }),
    };
  },
  Effect.mapError(because("The photo could not be read")),
);

/** Each slider that it sets, as one version of the photo to undo. */
const edit = Effect.fnUntraced(
  function* (
    registry: AtomRegistry,
    { label, by }: { readonly label: string; readonly by: string },
    settings: Given.Settings,
  ) {
    const item = yield* photoIn(registry);
    const edits = yield* versionedEditsOf(registry, item);
    yield* editingAnswers.edit_photo(
      {
        ...{ photo: idOf(item), label },
        ...(edits && { base: shownVersion(edits).id }),
        commands: Object.entries(settings).flatMap(([module, sliders]) =>
          Object.entries(sliders).map(([param, value]) => ({
            ...{ _tag: "adjust", layer: GlobalLayerId, module, param, value },
          })),
        ),
      },
      registry,
      by,
    );
  },
  Effect.mapError(({ message }) => notDone(message)),
);

const fetched = ({ address, path, method, body }: Given.Outgoing) =>
  Effect.tryPromise((signal) =>
    fetch(`https://${address}${path}`, {
      ...{ method, signal },
      // Nothing of the person goes along, and no other address is reached.
      ...{ credentials: "omit", referrerPolicy: "no-referrer" },
      ...{ redirect: "error", cache: "no-store" },
      ...(body !== undefined && {
        body: JSON.stringify(body),
        headers: { "content-type": "application/json" },
      }),
    }),
  );

const send = Effect.fnUntraced(
  function* (outgoing: Given.Outgoing) {
    const answer = yield* fetched(outgoing);
    const text = yield* Effect.tryPromise(() => answer.text());
    return { status: answer.status, text: text.slice(0, longestText) };
  },
  Effect.timeout(within),
  Effect.mapError(because("The address did not answer")),
);

const keep = (registry: AtomRegistry, id: string, kept: Given.Kept) =>
  Effect.suspend(() => {
    if (JSON.stringify(kept).length > longestText) {
      return Effect.fail(notDone("That is too much to keep"));
    }
    registry.update(keptByAtom, Record.set(id, kept));
    return Effect.void;
  });

/** What Fade does for the module with this id. */
export const primitivesFor = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  { id, label }: { readonly id: string; readonly label: string },
  /** Who has it edit, if that is an assistant. */
  caller: () => { readonly by: string } | null,
) {
  const store = yield* Effect.context<EditsStore>();
  const primitives: Given.Primitives = {
    look: Effect.provide(look(registry), store),
    know: know(registry),
    edit: (settings) =>
      Effect.suspend(() =>
        edit(registry, { label, by: caller()?.by ?? "" }, settings),
      ).pipe(Effect.provide(store)),
    send,
    kept: Effect.sync(() => registry.get(keptByAtom)[id] ?? {}),
    keep: (kept) => keep(registry, id, kept),
  };
  return primitives;
});
