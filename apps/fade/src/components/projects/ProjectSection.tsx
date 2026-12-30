import type { Picked } from "../../lib/projects/project-atoms";
import type { Project } from "../../lib/projects/projects";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Effect } from "effect";
import { Suspense, useState } from "react";
import { useAddPhotos } from "../../hooks/projects/useAddPhotos";
import { useOpenProject } from "../../hooks/projects/useOpenProject";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import { chosenFilesAtom } from "../../lib/photos/chosen-atoms";
import { galleryFilesAtom } from "../../lib/photos/gallery-atoms";
import {
  openedProjectAtom,
  openPhotos,
  wholePlace,
} from "../../lib/projects/project-atoms";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { AddPhotos } from "./AddPhotos";
import { NewProject } from "./NewProject";
import { SourceList } from "./SourceList";

/** What the open project is made of, and making another one from it. */
export function ProjectSection() {
  const t = useWords();
  const project = useAtomValue(openedProjectAtom);
  const { add, isAdding } = useAddPhotos();
  return (
    <CollapsibleSection
      title={t("project")}
      id="sidebarSectionCollapsedProject"
      icon={toolIcon("project")}
    >
      <div className="flex flex-col gap-4">
        {project ? (
          <>
            <Suspense fallback={<StudioLoading />}>
              <SourceList project={project} />
            </Suspense>
            <AddPhotos isDisabled={isAdding} onPick={(one) => void add(one)} />
          </>
        ) : (
          <Text>{t("project.notYet")}</Text>
        )}
        <MakeProject />
      </div>
    </CollapsibleSection>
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

/** Of the photos chosen together, or of all when they are not in one yet. */
function MakeProject() {
  const t = useWords();
  const place = useAtomValue(openPlaceAtom);
  const project = useAtomValue(openedProjectAtom);
  const chosen = useAtomValue(chosenFilesAtom);
  const files = useAtomValue(galleryFilesAtom);
  const [picked, setPicked] = useState<Picked>();
  const toast = useToast();
  const isOfOpen = !project && chosen.length === 0;
  if (!place || (project && chosen.length === 0)) return null;

  const label =
    chosen.length > 0
      ? t("project.newOf", { count: chosen.length })
      : t("project.make");
  return (
    <>
      <Button
        label={label}
        onClick={() =>
          setPicked({
            id: place.name,
            name: place.isOwn ? t("photos.here") : place.name,
            count: chosen.length || files.length,
            additions:
              chosen.length > 0
                ? Effect.succeed(openPhotos(place, chosen))
                : wholePlace(place),
          })
        }
        size="sm"
        variant="secondary"
        width="100%"
      />
      <NewProject
        isOpen={picked !== undefined}
        isOfOpen={isOfOpen}
        onClose={() => setPicked(undefined)}
        onMade={(made) => {
          if (isOfOpen) return;
          toast({
            body: t("project.made", { name: made.name }),
            endContent: <OpenMade project={made} />,
          });
        }}
        picked={picked}
      />
    </>
  );
}
