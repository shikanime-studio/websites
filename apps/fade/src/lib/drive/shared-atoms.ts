import type { ExportOptions } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import type { Draw } from "../releases/release-export";
import { projectFolders } from "@shikanime-studio/vfs/drive";
import { Effect, Equal, Option } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { keepAlive, make } from "effect/reactivity/Atom";
import { TRANSFERT_SITE } from "../config";
import { drawnGraph } from "../edits/edit-graph";
import { editsRuntime } from "../edits/edit-session";
import { globalLayer } from "../edits/edits";
import { settleEdits } from "../edits/together-atoms";
import { editsOfPhoto } from "../export/draw-photo";
import { exportName } from "../export/export";
import { exportedItemsAtom, showingProgress } from "../export/export-atoms";
import { exportEach } from "../export/export-each";
import { openedProjectAtom } from "../projects/project-atoms";
import { destinationsOf, markSent } from "../projects/projects";
import { changeProject, loadProject } from "../projects/projects-store";
import { releasing } from "../releases/release-export";
import { editsSavedAtom } from "../ui-atoms";
import { stopsAll } from "./drive-export";
import { sharedDrive } from "./drives";
import { sendFinished } from "./send-back";

/** The folders that people share in a project, and finished photos for them. */

/** Where people see those folders, and let Transfert show them. It leads back. */
export const sharedPage = (from: string) =>
  `${TRANSFERT_SITE}/projects?from=${encodeURIComponent(from)}`;

/** Asked only by what shows them, since it needs an account. */
export const sharedFoldersAtom = make(projectFolders({ url: TRANSFERT_SITE }));

/** Where each photo of the open project goes when it is done, by its id. */
const destinationsAtom = make((get) => {
  const project = get(openedProjectAtom);
  return destinationsOf(project ?? { sources: [], photos: [] });
});

/** Whether finished photos of the open project have somewhere to go. */
export const hasDestinationAtom = make((get) => get(destinationsAtom).size > 0);

export interface SendingState {
  /** The photos that it is about. */
  readonly items: readonly FileItem[];
  /** The names of the projects that they go to. */
  readonly names: readonly string[];
  /** What the person can only look at. */
  readonly isLookingOnly: boolean;
}

/** What sending would do now, with the photos that are chosen to export. */
export const sendingAtom = make((get): SendingState => {
  const destinations = get(destinationsAtom);
  const folders = getOrElse(get(sharedFoldersAtom), () => []);
  const items = get(exportedItemsAtom).filter(({ id }) => destinations.has(id));
  const names = new Map<string, string>();
  for (const { id } of items) {
    const { shared, name } = destinations.get(id)!;
    const folder = folders.find((one) => one.id === shared);
    names.set(shared, folder?.name ?? name);
  }
  return {
    items,
    names: [...names.values()],
    isLookingOnly: folders.some(({ id, canAdd }) => names.has(id) && !canAdd),
  };
});

/** What a photo looks like now, to tell whether it was changed. */
const drawnNow = (registry: AtomRegistry, key: string) =>
  Effect.map(editsOfPhoto(registry, key), (edits) =>
    drawnGraph(edits?.draft ?? [globalLayer]),
  );

/** Another one each time that photos were sent. */
const sentCountAtom = keepAlive(make(0));

export interface SentState {
  /** When the last of them was sent. */
  readonly at: number;
  /** The names of those that look another way since. */
  readonly changed: readonly string[];
}

/** What was sent of the photos to export; null when nothing was. */
const sentResultAtom = editsRuntime.atom((get) =>
  Effect.gen(function* () {
    get(sentCountAtom);
    get(editsSavedAtom);
    const opened = get(openedProjectAtom);
    const destinations = get(destinationsAtom);
    const { items } = get(sendingAtom);
    if (!opened || items.length === 0) return null;
    // The open one is as it was opened.
    const project = Option.getOrNull(yield* loadProject(opened.id));
    const sent = items.flatMap((item) => {
      const photo = project?.photos.find(({ id }) => id === item.id);
      return photo?.sent?.to === destinations.get(item.id)?.shared
        ? [{ item, sent: photo!.sent! }]
        : [];
    });
    if (sent.length === 0) return null;
    const changed: string[] = [];
    for (const { item, sent: before } of sent) {
      const drawn = yield* drawnNow(get.registry, item.key);
      if (!Equal.equals(drawn, before.drawn)) changed.push(item.name);
    }
    const at = Math.max(...sent.map(({ sent }) => sent.at));
    return { at, changed } satisfies SentState;
  }).pipe(Effect.orElseSucceed(() => null)),
);
export const sentAtom = make((get) =>
  getOrElse(get(sentResultAtom), () => null),
);

/**
 * Sends finished photos to the shared project that they belong to. One that was
 * sent before takes its old place.
 */
export const sendBackAtom = editsRuntime.fn((options: ExportOptions, get) =>
  Effect.gen(function* () {
    const { registry } = get;
    const opened = get(openedProjectAtom);
    const destinations = get(destinationsAtom);
    const { items } = get(sendingAtom);
    if (!opened || items.length === 0) return null;
    yield* settleEdits(registry);
    const sendOne = Effect.fnUntraced(function* (item: FileItem, draw: Draw) {
      const { shared: to } = destinations.get(item.id)!;
      const { type } = options;
      const project = Option.getOrNull(yield* loadProject(opened.id));
      const sent = project?.photos.find(({ id }) => id === item.id)?.sent;
      const before = sent?.to === to ? sent.files[type] : undefined;
      const drawn = yield* drawnNow(registry, item.key);
      const file = yield* draw(options);
      const drive = yield* sharedDrive(to).files;
      const { id, name } = yield* sendFinished(
        drive,
        before,
        exportName(item.name, type),
        file,
      );
      yield* changeProject(opened.id, (project) =>
        markSent(project, item.id, {
          ...{ to, at: Date.now(), drawn },
          files: { [type]: id },
        }),
      );
      return name;
    });
    return yield* releasing(registry, (exportOne) =>
      showingProgress(registry, (onProgress) =>
        exportEach(
          items,
          (item) => exportOne(item, (draw) => sendOne(item, draw)),
          { onProgress, stops: stopsAll },
        ),
      ),
    ).pipe(
      Effect.ensuring(
        Effect.sync(() => registry.update(sentCountAtom, (count) => count + 1)),
      ),
    );
  }),
);
