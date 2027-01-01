import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { useMemo } from "react";
import { sceneOfAtom, showsScenesAtom } from "../../lib/scenes/scene-atoms";
import { sectionsOf } from "../../lib/scenes/scenes";

/** The scenes of a list of photos, or none while they are not asked for. */
export function useSections(files: readonly FileItem[]) {
  const showsScenes = useAtomValue(showsScenesAtom);
  const sceneOf = useAtomValue(sceneOfAtom);
  return useMemo(
    () =>
      showsScenes
        ? sectionsOf(
            files.map(({ key }) => key),
            sceneOf,
          )
        : [],
    [files, sceneOf, showsScenes],
  );
}
