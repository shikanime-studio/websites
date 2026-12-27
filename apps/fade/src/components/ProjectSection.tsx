import type { Picked } from "../lib/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { Effect } from "effect";
import { useState } from "react";
import { useAddPhotos } from "../hooks/useAddPhotos";
import { chosenFilesAtom } from "../lib/copied-atoms";
import { galleryFilesAtom } from "../lib/gallery-atoms";
import {
  openedProjectAtom,
  openPhotos,
  wholePlace,
} from "../lib/project-atoms";
import { openPlaceAtom } from "../lib/ui-atoms";
import { AddPhotos } from "./AddPhotos";
import { CollapsibleSection } from "./CollapsibleSection";
import { toolIcon } from "./icons";
import { NewProject } from "./NewProject";
import { SourceList } from "./SourceList";

/** What the open project is made of, and making another one from it. */
export function ProjectSection() {
  const project = useAtomValue(openedProjectAtom);
  const { add, isAdding } = useAddPhotos();
  return (
    <CollapsibleSection
      title="Project"
      id="sidebarSectionCollapsedProject"
      icon={toolIcon("project")}
    >
      <div className="flex flex-col gap-4">
        {project ? (
          <>
            <SourceList project={project} />
            <AddPhotos isDisabled={isAdding} onPick={(one) => void add(one)} />
          </>
        ) : (
          <Text>
            These photos are not in a project yet. A project starts with the
            edits they have.
          </Text>
        )}
        <MakeProject />
      </div>
    </CollapsibleSection>
  );
}

/** Of the photos chosen together, or of all when they are not in one yet. */
function MakeProject() {
  const place = useAtomValue(openPlaceAtom);
  const project = useAtomValue(openedProjectAtom);
  const chosen = useAtomValue(chosenFilesAtom);
  const files = useAtomValue(galleryFilesAtom);
  const [picked, setPicked] = useState<Picked>();
  if (!place || (project && chosen.length === 0)) return null;

  const label =
    chosen.length > 0
      ? `New project of ${chosen.length} photos`
      : "Make a project";
  return (
    <>
      <Button
        label={label}
        onClick={() =>
          setPicked({
            id: place.name,
            name: place.name,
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
        onClose={() => setPicked(undefined)}
        picked={picked}
      />
    </>
  );
}
