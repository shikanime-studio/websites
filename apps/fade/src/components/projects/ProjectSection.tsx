import type { Picked } from "../../lib/projects/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { cameraAtom } from "../../lib/camera/camera-atoms";
import { toolIcon } from "../../lib/icons";
import { galleryFilesAtom } from "../../lib/photos/gallery-atoms";
import {
  openedProjectAtom,
  wholePlace,
} from "../../lib/projects/project-atoms";
import { openPlaceAtom } from "../../lib/ui-atoms";
import { CameraConnection } from "../camera/CameraConnection";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { NewProject } from "./NewProject";
import { SourceList } from "./SourceList";
import { WatchedFolder } from "./WatchedFolder";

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
          <Part>
            <SourceList project={project} />
          </Part>
          {project.photos.length > 0 && <ConnectedCamera />}
          <WatchedFolder />
        </div>
      ) : (
        <MakeProject />
      )}
    </CollapsibleSection>
  );
}

/** Only while it is connected: the way to connect it is where photos are added. */
function ConnectedCamera() {
  const isOff = useAtomValue(cameraAtom)._tag === "Off";
  return isOff ? null : <CameraConnection />;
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
