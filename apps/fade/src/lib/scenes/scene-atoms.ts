import type { AtomContext } from "effect/reactivity/Atom";
import type { FileItem } from "../photos/fs";
import type { Findings } from "../shoot/shoot";
import type { Marks, Scene, Shot } from "./scenes";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import {
  keepAlive,
  kvs,
  make,
  runtime,
  writable,
} from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { foundTimesAtom } from "../ratings/found-atoms";
import { settingActionAtom, settingsAtom } from "../settings";
import { knownAtom, rememberShootAtom } from "../shoot/findings-atoms";
import { layersOf } from "../shoot/likeness";
import {
  joinBefore,
  MarksSchema,
  renameScene,
  scenesOf,
  startAt,
} from "./scenes";

/** The scenes of the open place, and what someone changed about them. */

const marksAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-scenes",
    schema: MarksSchema,
    defaultValue: (): Marks => ({}),
  }),
);

/** Whether the photos of the Library are put together by scene. */
export const showsScenesAtom = writable(
  (get): boolean => get(settingsAtom).libraryScenes ?? false,
  (ctx, value: boolean) =>
    ctx.set(settingActionAtom, { _tag: "set", id: "libraryScenes", value }),
);

/** Made once for each photo, and only where two have to be compared. */
const lookOnce = (findings: Findings | undefined): Shot["look"] => {
  let layers: ReturnType<Shot["look"]>;
  return () => (layers ??= findings && layersOf(findings.look));
};

/**
 * A photo as a scene takes it. Stars that are written into it change its key,
 * but neither its name nor when it was taken.
 */
const shotsBy = (get: AtomContext) => {
  get(rememberShootAtom);
  const times = get(foundTimesAtom);
  const known = get(knownAtom);
  return ({ key, name, modifiedAt }: FileItem): Shot => {
    const at = times.get(key) ?? modifiedAt;
    const mark = JSON.stringify([name, at]);
    return { ...{ key, mark, at }, look: lookOnce(known.get(key)) };
  };
};

/** All scenes, also of photos that a filter hides. */
export const scenesAtom = make((get): readonly Scene[] =>
  scenesOf(
    get(galleryFilesAtom).map(shotsBy(get)),
    get(marksAtom),
    PAGE_POLICY.scenes,
  ),
);

/** The scene that each photo is in, by its key. */
export const sceneOfAtom = make(
  (get): ReadonlyMap<string, Scene> =>
    new Map(
      get(scenesAtom).flatMap((scene) =>
        scene.shots.map(({ key }) => [key, scene] as const),
      ),
    ),
);

/** What someone does to the scenes. */
export type SceneChange =
  | { readonly _tag: "join"; readonly scene: Scene }
  | { readonly _tag: "rename"; readonly scene: Scene; readonly name: string }
  /** With the earliest of these photos, and shows the scenes. */
  | { readonly _tag: "start"; readonly files: readonly FileItem[] };

const changed = (
  marks: Marks,
  change: Exclude<SceneChange, { _tag: "start" }>,
): Marks =>
  change._tag === "join"
    ? joinBefore(marks, change.scene)
    : renameScene(marks, change.scene, change.name);

export const changeScenesAtom = writable(
  () => null,
  (ctx, change: SceneChange) => {
    const marks = ctx.get(marksAtom);
    if (change._tag !== "start") {
      ctx.set(marksAtom, changed(marks, change));
      return;
    }
    const keys = new Set(change.files.map(({ key }) => key));
    const first = ctx
      .get(scenesAtom)
      .flatMap(({ shots }) => shots)
      .find(({ key }) => keys.has(key));
    if (!first) return;
    ctx.set(marksAtom, startAt(marks, first));
    ctx.set(showsScenesAtom, true);
  },
);
