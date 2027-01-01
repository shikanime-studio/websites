import type { Project } from "../../lib/projects/projects";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { CloudOff, ImageOff } from "lucide-react";
import { useAddPhotos } from "../../hooks/projects/useAddPhotos";
import { useWords } from "../../i18n/messages";
import { boxStateAtom } from "../../lib/box/box-atoms";
import { problemOf } from "../../lib/box/box-message";
import { cameraAtom } from "../../lib/camera/camera-atoms";
import { BoxHelp } from "../box/BoxHelp";
import { CameraConnection } from "../camera/CameraConnection";
import { AddPhotos } from "./AddPhotos";
import { SourceList } from "./SourceList";

/** A project of which nothing can be shown, or that has nothing in it. */
export function EmptyProject({ project }: { project: Project }) {
  const t = useWords();
  const { add, isAdding } = useAddPhotos();
  const box = useAtomValue(boxStateAtom);
  const isShooting = useAtomValue(cameraAtom)._tag !== "Off";
  const isEmpty = project.photos.length === 0;
  if (isEmpty && project.sync === "on" && !box.isSynced) {
    return box.stopped ? (
      <EmptyState
        title={t(problemOf(box.stopped))}
        icon={<CloudOff className="h-16 w-16 opacity-30" />}
        actions={<BoxHelp state={box} />}
      />
    ) : (
      <StudioLoading label={t("project.arriving")} />
    );
  }
  return (
    <div className="flex max-w-sm flex-col items-center gap-6 p-6">
      <EmptyState
        title={t(isEmpty ? "photos.noneIn" : "photos.unreadable", {
          name: project.name,
        })}
        icon={<ImageOff className="h-16 w-16 opacity-30" />}
      />
      {isEmpty ? (
        <div className="flex flex-col gap-3">
          {/* A shoot waits for its first photo, and not for a folder. */}
          {!isShooting && (
            <AddPhotos isDisabled={isAdding} onPick={(one) => void add(one)} />
          )}
          <CameraConnection />
        </div>
      ) : (
        <div className="w-full">
          <SourceList project={project} />
        </div>
      )}
    </div>
  );
}
