import type { FileToSend } from "@shikanime-studio/foundation/sending/files";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { Effect } from "effect";
import { EditsStore } from "../edits/edits-store";
import { settleEdits } from "../edits/together-atoms";
import { exportName } from "./export";
import {
  exportedItemsAtom,
  exportPatternAtom,
  usedOptionsAtom,
} from "./export-atoms";
import { exportOne } from "./exporting";

/**
 * The chosen photos, as files that are drawn once they are asked for. Ask for
 * one after the other, as each fills the graphics card.
 */
export const filesToSend = Effect.fnUntraced(function* (
  registry: AtomRegistry,
) {
  const store = yield* EditsStore;
  const options = registry.get(usedOptionsAtom);
  const pattern = registry.get(exportPatternAtom);
  return registry
    .get(exportedItemsAtom)
    .map((item, at, { length: of }): FileToSend => ({
      name: exportName(item.name, options.type, {
        ...{ pattern, number: at + 1, of },
      }),
      read: Effect.gen(function* () {
        // Edits may still be on their way to the chosen photos.
        yield* settleEdits(registry);
        return yield* exportOne(registry, item, (draw) => draw(options));
      }).pipe(Effect.provideService(EditsStore, store)),
    }));
});
