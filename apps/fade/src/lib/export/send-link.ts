import type { FileToSend } from "@shikanime-studio/foundation/sending/files";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import { Effect } from "effect";
import { editsRuntime } from "../edits/edit-session";
import { globalLayer } from "../edits/edits";
import { EditsStore } from "../edits/edits-store";
import { settleEdits } from "../edits/together-atoms";
import { editsKeyOf } from "../photos/fs";
import { drawPhoto, editsOfPhoto } from "./draw-photo";
import { exportName } from "./export";
import {
  exportedItemsAtom,
  exportPatternAtom,
  usedOptionsAtom,
} from "./export-atoms";

/** The steps that a photo has now. A link makes no version of them. */
const graphNow = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
) {
  const edits = yield* editsOfPhoto(registry, yield* editsKeyOf(item));
  return edits?.draft ?? [globalLayer];
});

/**
 * The chosen photos with their edits, for a link. Each is drawn when the window
 * asks for it, one after the other, as each fills the graphics card.
 */
export const filesToSendAtom = editsRuntime.fn((_: void, get) =>
  Effect.map(EditsStore, (store): readonly FileToSend[] => {
    const { registry } = get;
    const options = get(usedOptionsAtom);
    const pattern = get(exportPatternAtom);
    return get(exportedItemsAtom).map((item, at, { length: of }) => ({
      name: exportName(item.name, options.type, {
        pattern,
        number: at + 1,
        of,
      }),
      read: Effect.gen(function* () {
        // Edits may still be on their way to the chosen photos.
        yield* settleEdits(registry);
        const graph = yield* graphNow(registry, item);
        return yield* drawPhoto(registry, item, graph, options);
      }).pipe(Effect.provideService(EditsStore, store)),
    }));
  }),
);
