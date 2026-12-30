import type {
  FileToSend,
  SentLink,
} from "@shikanime-studio/foundation/sending/files";
import type { FnContext } from "effect/reactivity/Atom";
import type { Drawn, ReleaseSource } from "../releases/release-export";
import type { Release } from "../releases/releases";
import { Effect } from "effect";
import { fn } from "effect/reactivity/Atom";
import { call } from "../../rpc/client";
import { editsRuntime } from "../edits/edit-session";
import { EditsStore } from "../edits/edits-store";
import { settleEdits } from "../edits/together-atoms";
import { openedProjectAtom } from "../projects/project-atoms";
import { isProjectPlace } from "../projects/project-place";
import { sharedProjectOf } from "../projects/projects";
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
  usedOptionsAtom,
} from "./export-atoms";

/** Photos for a link, and what they are kept as once it is there. */
export interface Sending {
  readonly files: readonly FileToSend[];
  /** The open project; null when the photos are in none. */
  readonly project: string | null;
  readonly source: ReleaseSource;
  /** What each photo was drawn with, by its place among the files. */
  readonly drawn: ReadonlyMap<number, Drawn>;
}

/**
 * The chosen photos with their edits, or those of a release as they were. Each
 * is drawn when the window asks for it, one after the other, as each fills the
 * graphics card.
 */
export const sendingAtom = editsRuntime.fn(
  (release: Release | null, { registry }: FnContext) =>
    Effect.map(EditsStore, (store): Sending => {
      const place = registry.get(openPlaceAtom);
      const items = release
        ? itemsOf(registry.get(releasableAtom), release)
        : registry.get(exportedItemsAtom);
      const options = release?.exports.at(-1) ?? registry.get(usedOptionsAtom);
      const pattern = registry.get(exportPatternAtom);
      const source = release ? asReleased(release) : asTheyAre;
      const drawn = new Map<number, Drawn>();
      const files = items.map((item, at, { length: of }) => ({
        name: exportName(item.name, options.type, {
          pattern,
          number: at + 1,
          of,
        }),
        read: Effect.gen(function* () {
          // Edits may still be on their way to the chosen photos.
          yield* settleEdits(registry);
          const note = (one: Drawn) => drawn.set(at, one);
          return yield* drawWith(registry, item, source, note, options);
        }).pipe(Effect.provideService(EditsStore, store)),
      }));
      const project = isProjectPlace(place) ? place.project.id : null;
      return { files, project, source, drawn };
    }),
);

/**
 * Keeps photos of a project that were sent as a release, with their link. When
 * all of them are of one shared project, its people see the link too.
 */
export const keepSentAtom = fn(
  Effect.fnUntraced(function* (
    { sending, link }: { sending: Sending; link: SentLink },
    { registry }: FnContext,
  ) {
    const { project, source } = sending;
    if (project === null) return;
    const drawn = [...sending.drawn.values()];
    const release = yield* keepDrawn(registry, project, drawn, source, link);
    const opened = registry.get(openedProjectAtom);
    if (!release || opened?.id !== project) return;
    const shared = sharedProjectOf(
      opened,
      drawn.map(({ photo }) => photo.id),
    );
    if (shared === null) return;
    const { id, expiresAt, count: photos } = link;
    const { number, name } = release;
    yield* call((client) =>
      client("keepRelease", {
        project: shared,
        release: { id, number, name, photos, expiresAt },
      }),
    ).pipe(
      Effect.tapCause((cause) =>
        Effect.logWarning("The project was not told of a link:", cause),
      ),
    );
  }),
);
