import type { FnContext } from "effect/reactivity/Atom";
import { handOver } from "@shikanime-studio/foundation/handover";
import { Effect } from "effect";
import { TRANSFERT_SITE } from "../config";
import { editsRuntime } from "../edits/edit-session";
import { EditsStore } from "../edits/edits-store";
import { settleEdits } from "../edits/together-atoms";
import { exportName } from "./export";
import {
  exportedItemsAtom,
  exportPatternAtom,
  showingProgress,
  usedOptionsAtom,
} from "./export-atoms";
import { exportOne } from "./exporting";

interface Sending {
  readonly title: string;
  /** The path of the page that they are on. */
  readonly back: string;
}

/**
 * Draws the chosen photos and hands them over to Transfert, one after the
 * other, as each fills the graphics card. Answers with the address where the
 * person sends them, or with null when there are none.
 */
export const sendLinkAtom = editsRuntime.fn(
  Effect.fnUntraced(function* (
    { title, back }: Sending,
    { registry }: FnContext,
  ) {
    const store = yield* EditsStore;
    const items = registry.get(exportedItemsAtom);
    if (items.length === 0) return null;
    const options = registry.get(usedOptionsAtom);
    const pattern = registry.get(exportPatternAtom);
    const files = items.map((item, at, { length: of }) => ({
      name: exportName(item.name, options.type, {
        ...{ pattern, number: at + 1, of },
      }),
      read: Effect.gen(function* () {
        // Edits may still be on their way to the chosen photos.
        yield* settleEdits(registry);
        return yield* exportOne(registry, item, (draw) => draw(options));
      }).pipe(Effect.provideService(EditsStore, store)),
    }));
    const { url } = yield* showingProgress(registry, (show) =>
      handOver(
        { site: TRANSFERT_SITE, app: "fade", files, title, back },
        ({ done, total: of }) => show({ at: done + 1, of }),
      ),
    );
    return url;
  }),
);
