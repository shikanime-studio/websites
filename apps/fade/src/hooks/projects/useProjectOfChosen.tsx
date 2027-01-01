import type { FileItem } from "../../lib/photos/fs";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { Effect } from "effect";
import { OpenMade } from "../../components/projects/OpenMade";
import { useWords } from "../../i18n/messages";
import { openPhotos } from "../../lib/projects/project-atoms";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { useNewProject } from "./useNewProject";

/** Makes a project of some of the open photos, and stays where they are. */
export function useProjectOfChosen(files: readonly FileItem[]) {
  const t = useWords();
  const toast = useToast();
  const place = useAtomValue(openPlaceAtom);
  const { make, isMaking } = useNewProject({
    onMade: (made) =>
      toast({
        body: t("project.made", { name: made.name }),
        endContent: <OpenMade project={made} />,
      }),
  });
  const makeOfChosen = () => {
    if (!place) return;
    void make({
      name: place.isOwn ? t("photos.here") : place.name,
      count: files.length,
      additions: Effect.succeed(openPhotos(place, files)),
    });
  };
  return { make: makeOfChosen, isMaking };
}
