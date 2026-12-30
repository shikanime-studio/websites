import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { ExportProgress } from "../export/export-each";
import type { FileItem } from "../photos/fs";
import type { Places } from "./match";
import { Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { drawnGraph } from "../edits/edit-graph";
import { editsRuntime } from "../edits/edit-session";
import { globalLayer, systemStamp } from "../edits/edits";
import { changeAll, settleEdits } from "../edits/together-atoms";
import { editsOfPhoto } from "../export/draw-photo";
import { chosenFilesAtom, isPhoto } from "../photos/chosen-atoms";
import { editsKeyOf } from "../photos/fs";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { openPhotoAtom } from "../photos/photo-atoms";
import { pictureOf } from "../retouch/picture";
import { lightOf, matchLight, moveTo, placesOf, withPlaces } from "./match";

/** Colors are the same in a small picture, and it is drawn many times. */
const MatchLongEdge = 128;

/** Of a step that is only drawn, and never kept. */
const MatchStepId = "match";

/** The photos that take the colors of the one on screen: the others chosen. */
export const matchTargetsAtom = make((get): readonly FileItem[] => {
  const shown = get(selectedItemAtom);
  return get(chosenFilesAtom).filter(
    (item) => isPhoto(item) && item.name !== shown?.name,
  );
});

export const matchProgressAtom = keepAlive(make<ExportProgress | null>(null));

/** Opens a photo with its edits, to look at it with sliders elsewhere. */
const openToMatch = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
) {
  const key = yield* editsKeyOf(item);
  const edits = yield* editsOfPhoto(registry, key);
  const graph = edits?.draft ?? [globalLayer];
  const opened = openPhotoAtom(item);
  yield* mount(registry, opened);
  const { photo } = yield* getResult(registry, opened);
  const drawn = Effect.fnUntraced(function* (places: Places) {
    const { bitmap } = yield* photo.render({
      overlays: drawnGraph(withPlaces(graph, places, () => MatchStepId)),
      options: { longEdge: MatchLongEdge },
    });
    const picture = pictureOf(bitmap);
    bitmap.close();
    return lightOf(picture);
  });
  return { key, start: placesOf(graph), drawn };
});

/**
 * Gives the other chosen photos the colors of the one on screen, as one change.
 * Nothing changes when it is stopped before the last.
 */
export const matchAtom = keepAlive(
  editsRuntime.fn(
    Effect.fnUntraced(
      function* (_: void, get: FnContext) {
        const { registry } = get;
        const shown = registry.get(selectedItemAtom);
        const targets = registry.get(matchTargetsAtom);
        if (!shown || targets.length === 0) return { matched: 0, failed: 0 };
        yield* settleEdits(registry);
        const wanted = yield* openToMatch(registry, shown).pipe(
          Effect.flatMap(({ start, drawn }) => drawn(start)),
          Effect.scoped,
        );
        const found = new Map<string, Places>();
        const items: FileItem[] = [];
        for (const [index, item] of targets.entries()) {
          registry.set(matchProgressAtom, {
            at: index + 1,
            of: targets.length,
          });
          yield* openToMatch(registry, item).pipe(
            Effect.flatMap(({ key, start, drawn }) =>
              Effect.map(matchLight(start, wanted, drawn), (places) => {
                found.set(key, places);
                items.push(item);
              }),
            ),
            Effect.scoped,
            Effect.catch((error) =>
              Effect.logError("Could not match a photo:", error),
            ),
          );
        }
        const { failed } = yield* changeAll(
          items,
          (edits, key) => {
            const places = found.get(key);
            return places ? moveTo(edits, places, systemStamp) : edits;
          },
          registry,
        );
        const matched = items.length - failed;
        return { matched, failed: targets.length - matched };
      },
      (effect, _, { registry }) =>
        Effect.ensuring(
          effect,
          Effect.sync(() => registry.set(matchProgressAtom, null)),
        ),
    ),
  ),
);
