import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import type { BodyTone } from "./body-tone";
import { Effect, Result } from "effect";
import { keepAlive } from "effect/reactivity/Atom";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { drawnGraph } from "../edits/edit-graph";
import { editsRuntime } from "../edits/edit-session";
import { createEdits, systemStamp } from "../edits/edits";
import { changeAll, settleEdits } from "../edits/together-atoms";
import { editsOfPhoto } from "../export/draw-photo";
import { foundPeopleAtom } from "../people/people-atoms";
import { targetFilesAtom } from "../photos/chosen-atoms";
import { editsKeyOf } from "../photos/fs";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { openPhotoAtom } from "../photos/photo-atoms";
import { uncropped } from "../shoot/match";
import { findTones, toneBodies, withTones } from "./body-tone";
import { pictureOf } from "./picture";

/** Of a step that is only drawn, and never kept. */
const ToneStepId = "tone";

/** What the bodies of a photo need, with the key of its edits. */
const lookAt = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
) {
  const key = yield* editsKeyOf(item);
  const edits = yield* editsOfPhoto(registry, key);
  const graph = uncropped((edits ?? createEdits(systemStamp)).draft);
  const people = yield* getResult(registry, foundPeopleAtom(item));
  const count = people?.count ?? 0;
  if (!people || count === 0) return { item, key, count, tones: [] };
  const opened = openPhotoAtom(item);
  yield* mount(registry, opened);
  const { photo } = yield* getResult(registry, opened);
  const drawn = Effect.fnUntraced(function* (tones: readonly BodyTone[]) {
    const { bitmap } = yield* photo.render({
      overlays: drawnGraph(
        withTones(graph, tones, count, () => `${ToneStepId}${tones.length}`),
      ),
      options: { longEdge: PAGE_POLICY.edge.skin },
    });
    const picture = pictureOf(bitmap);
    bitmap.close();
    return picture;
  });
  const tones = yield* findTones(people, drawn, PAGE_POLICY.bodyTone);
  return { item, key, count, tones };
}, Effect.scoped);

/** Looks at each of them. It only fails when none could be looked at. */
const lookAtAll = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
) {
  const looked = yield* Effect.forEach(items, (item) =>
    lookAt(registry, item).pipe(
      Effect.tapError((error) =>
        Effect.logError("Could not match a body to its face:", error),
      ),
      Effect.result,
    ),
  );
  const [failed] = looked.filter(Result.isFailure);
  const found = looked.flatMap((one) =>
    Result.isSuccess(one) ? [one.success] : [],
  );
  if (failed && found.length === 0) return yield* Effect.fail(failed.failure);
  return found;
});

/**
 * Brings the skin of everyone's body to the color of their face, in the chosen
 * photos, as one change. It answers with how many people it was done for, and
 * with the photo that was on screen.
 */
export const toneBodiesAtom = keepAlive(
  editsRuntime.fn(
    Effect.fnUntraced(function* (_: void, { registry }: FnContext) {
      const shown = registry.get(selectedItemAtom);
      if (!shown) return null;
      yield* settleEdits(registry);
      const found = yield* lookAtAll(registry, registry.get(targetFilesAtom));
      const byKey = new Map(found.map((one) => [one.key, one]));
      yield* changeAll(
        found.filter(({ tones }) => tones.length > 0).map(({ item }) => item),
        (edits, key) => {
          const one = byKey.get(key);
          return one
            ? toneBodies(edits, one.tones, one.count, systemStamp)
            : edits;
        },
        registry,
      );
      const count = found.reduce((sum, { tones }) => sum + tones.length, 0);
      return { item: shown.key, count };
    }),
  ),
);
