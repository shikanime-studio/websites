import type { Picked } from "../../lib/projects/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense, useState } from "react";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import { galleryFilesAtom } from "../../lib/photos/gallery-atoms";
import {
  openedProjectAtom,
  wholePlace,
} from "../../lib/projects/project-atoms";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { NewProject } from "./NewProject";
import { SourceList } from "./SourceList";

/** What the open project is made of. */
export function ProjectSection() {
  const t = useWords();
  const project = useAtomValue(openedProjectAtom);
  return (
    <CollapsibleSection
      title={t("project")}
      id="sidebarSectionCollapsedProject"
      icon={toolIcon("project")}
    >
      {project ? (
        <div className="flex flex-col gap-4">
          <Suspense fallback={<StudioLoading />}>
            <SourceList project={project} />
          </Suspense>
        </div>
      ) : (
        <MakeProject />
      )}
    </CollapsibleSection>
  );
}

/** Of all photos, when they are not in one yet. */
function MakeProject() {
  const t = useWords();
  const place = useAtomValue(openPlaceAtom);
  const files = useAtomValue(galleryFilesAtom);
  const [picked, setPicked] = useState<Picked>();
  if (!place) return null;
  return (
    <>
      <Button
        label={t("project.make")}
        onClick={() =>
          setPicked({
            id: place.name,
            name: place.isOwn ? t("photos.here") : place.name,
            count: files.length,
            additions: wholePlace(place),
          })
        }
        size="sm"
        variant="secondary"
        width="100%"
      />
      <NewProject
        isOpen={picked !== undefined}
        isOfOpen
        onClose={() => setPicked(undefined)}
        picked={picked}
      />
    </>
  );
}
