import type { FileItem } from "../../lib/photos/fs";
import type { Project } from "../../lib/projects/projects";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { Effect } from "effect";
import { useOpenProject } from "../../hooks/projects/useOpenProject";
import { useWords } from "../../i18n/messages";
import { openPhotos } from "../../lib/projects/project-atoms";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { NewProject } from "./NewProject";

/** Makes a project of some photos, and stays where they are. */
export function ProjectOfChosen({
  files,
  isOpen,
  onClose,
}: {
  readonly files: readonly FileItem[];
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  const t = useWords();
  const toast = useToast();
  const place = useAtomValue(openPlaceAtom);
  if (!place) return null;
  return (
    <NewProject
      isOpen={isOpen}
      onClose={onClose}
      onMade={(made) =>
        toast({
          body: t("project.made", { name: made.name }),
          endContent: <OpenMade project={made} />,
        })
      }
      picked={{
        id: place.name,
        name: place.isOwn ? t("photos.here") : place.name,
        count: files.length,
        additions: Effect.succeed(openPhotos(place, files)),
      }}
    />
  );
}

/** The way to a project that was made while another one is open. */
function OpenMade({ project }: { project: Project }) {
  const t = useWords();
  const { open, isOpening } = useOpenProject(project);
  return (
    <Button
      isLoading={isOpening}
      label={t("project.openMade")}
      onClick={() => void open()}
      size="sm"
      variant="secondary"
    />
  );
}
