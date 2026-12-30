import type { FnContext } from "effect/reactivity/Atom";
import type { Drawn } from "../releases/release-export";
import type { Release } from "../releases/releases";
import { handOver } from "@shikanime-studio/foundation/handover";
import { Effect } from "effect";
import { TRANSFERT_SITE } from "../config";
import { editsRuntime } from "../edits/edit-session";
import { EditsStore } from "../edits/edits-store";
import { settleEdits } from "../edits/together-atoms";
import { openedProjectAtom } from "../projects/project-atoms";
import { isProjectPlace } from "../projects/project-place";
import { sharedProjectOf } from "../projects/projects";
import { rememberHandedOver } from "../releases/handed-over";
import { itemsOf, releasableAtom } from "../releases/release-atoms";
import {
  asReleased,
  asTheyAre,
  drawWith,
  keepDrawn,
} from "../releases/release-export";
import { openPlaceAtom } from "../ui-atoms";
import { exportName } from "./export";
import {
  exportedItemsAtom,
  exportPatternAtom,
  showingProgress,
  usedOptionsAtom,
} from "./export-atoms";

/** What to send: the chosen photos with their edits, or those of a release. */
interface Sending {
  readonly release: Release | null;
  readonly title: string;
  /** The path of the page that they are on. */
  readonly back: string;
}

/**
 * Draws photos and hands them over to Transfert, one after the other, as each
 * fills the graphics card. Answers with the address where the person sends
 * them, or with null when there are none. Those of a project are a release from
 * here on, and get their link once it is made: see `handed-over.ts`.
 */
export const sendLinkAtom = editsRuntime.fn(
  Effect.fnUntraced(function* (
    { release, title, back }: Sending,
    { registry }: FnContext,
  ) {
    const store = yield* EditsStore;
    const items = release
      ? itemsOf(registry.get(releasableAtom), release)
      : registry.get(exportedItemsAtom);
    if (items.length === 0) return null;
    const options = release?.exports.at(-1) ?? registry.get(usedOptionsAtom);
    const pattern = registry.get(exportPatternAtom);
    const source = release ? asReleased(release) : asTheyAre;
    // What was open when they began is what they are of.
    const place = registry.get(openPlaceAtom);
    const opened = registry.get(openedProjectAtom);
    const arrived: Drawn[] = [];
    const files = items.map((item, at, { length: of }) => ({
      name: exportName(item.name, options.type, {
        ...{ pattern, number: at + 1, of },
      }),
      read: Effect.gen(function* () {
        // Edits may still be on their way to the chosen photos.
        yield* settleEdits(registry);
        const note = (one: Drawn) => arrived.push(one);
        return yield* drawWith(registry, item, source, note, options);
      }).pipe(Effect.provideService(EditsStore, store)),
    }));
    const { id, url } = yield* showingProgress(registry, (show) =>
      handOver(
        { site: TRANSFERT_SITE, app: "fade", files, title, back },
        ({ done, total: of }) => show({ at: done + 1, of }),
      ),
    );
    if (!isProjectPlace(place)) return url;
    const project = place.project.id;
    const kept = yield* keepDrawn(registry, project, arrived, source);
    if (kept) {
      const photos = arrived.map(({ photo }) => photo.id);
      const shared =
        opened?.id === project ? sharedProjectOf(opened, photos) : null;
      yield* rememberHandedOver({
        id,
        project,
        number: kept.number,
        shared,
      }).pipe(
        // The photos are there, and can be sent all the same.
        Effect.catch((error) =>
          Effect.logWarning("The release will not know its link:", error),
        ),
      );
    }
    return url;
  }),
);
