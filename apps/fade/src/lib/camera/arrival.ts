import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Project } from "../projects/projects";
import type { Arrival } from "./camera";
import { cameraOf } from "@shikanime-studio/images";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { Effect, Option, Stream } from "effect";
import { getResult, toStream } from "effect/reactivity/AtomRegistry";
import { galleryViewAtom } from "../photos/gallery-atoms";
import {
  addTo,
  copiesOf,
  openedProjectAtom,
  refreshOpened,
} from "../projects/project-atoms";
import { chosenAtom, selectedNameAtom } from "../ui-atoms";
import { shotName } from "./shot-name";

/** A photo of the camera goes in the project that is open, and on screen. */

const isProject = (project: Project | null) => project !== null;

/** Waits for a project, when none is open. */
const openedOne = (registry: AtomRegistry) =>
  toStream(registry, openedProjectAtom).pipe(
    Stream.filter(isProject),
    Stream.runHead,
    Effect.flatMap(
      Option.match({ onNone: () => Effect.never, onSome: Effect.succeed }),
    ),
  );

/** Keeps a copy of the photo in this browser, under a name of its own. */
export const copyOf = Effect.fnUntraced(function* ({ name, bytes }: Arrival) {
  const file = new File([bytes], name);
  const { exif } = yield* PhotoReader;
  const tags = yield* Effect.orElseSucceed(
    exif({ file, mimeType: mediaTypeOf(name) }),
    () => [],
  );
  return yield* copiesOf([new File([file], shotName(name, cameraOf(tags)))]);
});

/** Puts that copy in the open project, and says what it is called there. */
export const addCopy = Effect.fnUntraced(function* (
  additions: Effect.Success<ReturnType<typeof copyOf>>,
  registry: AtomRegistry,
) {
  const { id } = yield* openedOne(registry);
  const project = yield* addTo(id, additions, registry);
  yield* refreshOpened(project, registry);
  const copies = new Set(
    additions.flatMap(({ files }) => files.map(({ file }) => file)),
  );
  return project.photos.find(({ file }) => copies.has(file))?.name ?? null;
});

/**
 * Whether the next photo may take the screen. Whoever went to another one, or
 * chose several, is at work there.
 */
export const isFollowing = (last: string | null, registry: AtomRegistry) =>
  registry.get(chosenAtom).size === 0 &&
  (last === null || registry.get(selectedNameAtom) === last);

/** What a photo is called on screen, unless the filter hides it. */
export const shownName = Effect.fnUntraced(function* (
  name: string,
  registry: AtomRegistry,
) {
  const { files } = yield* getResult(registry, galleryViewAtom, {
    suspendOnWaiting: true,
  });
  // A JPEG and the RAW of the same shot are one photo.
  const shown = files.find((file) =>
    [file, ...file.sidecars].some((one) => one.name === name),
  );
  return shown?.name ?? null;
});
