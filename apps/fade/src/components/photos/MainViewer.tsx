import type { Place } from "../../lib/projects/place";
import type { Project } from "../../lib/projects/projects";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { ChevronLeft, ChevronRight, CloudOff, ImageOff } from "lucide-react";
import { Suspense } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useAddPhotos } from "../../hooks/projects/useAddPhotos";
import { useLastFolder } from "../../hooks/projects/useLastFolder";
import { useWords } from "../../i18n/messages";
import { findDrive } from "../../lib/drive/drives";
import { silentPlaceAtom } from "../../lib/photos/gallery-atoms";
import { listingAtom } from "../../lib/photos/photo-atoms";
import { drivesAtom } from "../../lib/plugins/plugin-atoms";
import { isInDrive, kindOf } from "../../lib/projects/place";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { ConnectAgain } from "../drive/ConnectAgain";
import { AddPhotos } from "../projects/AddPhotos";
import { ReopenFolder } from "../projects/ReopenFolder";
import { SourceList } from "../projects/SourceList";
import { FileViewer } from "./FileViewer";

export function MainViewer() {
  const t = useWords();
  const { selectedFile, files, selectedIndex, navigateNext, navigatePrevious } =
    useGallery();

  if (files.length === 0) {
    return <EmptyMainViewer />;
  }

  const canGoPrevious = selectedIndex > 0;
  const canGoNext = selectedIndex < files.length - 1;

  return (
    <div className="bg-body relative flex min-h-0 min-w-0 flex-1 items-center justify-center">
      <div className="absolute left-4 z-10 max-md:portrait:hidden">
        <IconButton
          variant="ghost"
          label={t("photos.previous")}
          icon={<ChevronLeft className="h-8 w-8" />}
          isDisabled={!canGoPrevious}
          onClick={navigatePrevious}
        />
      </div>

      <div className="flex h-full min-w-0 flex-1 items-center justify-center p-6 max-md:portrait:p-2">
        <Suspense fallback={<StudioLoading size="lg" />}>
          {selectedFile ? <FileViewer fileItem={selectedFile} /> : null}
        </Suspense>
      </div>

      <div className="absolute right-4 z-10 max-md:portrait:hidden">
        <IconButton
          variant="ghost"
          label={t("photos.next")}
          icon={<ChevronRight className="h-8 w-8" />}
          isDisabled={!canGoNext}
          onClick={navigateNext}
        />
      </div>
    </div>
  );
}

function EmptyMainViewer() {
  const t = useWords();
  const last = useLastFolder();
  const silent = useAtomValue(silentPlaceAtom);
  const project = useAtomValue(openedProjectAtom);
  return (
    <div className="bg-surface/50 relative flex min-h-0 min-w-0 flex-1 items-center justify-center">
      {last ? (
        <ReopenFolder {...last} />
      ) : silent && isInDrive(silent.kept) ? (
        <SilentDrive place={silent} />
      ) : project ? (
        <EmptyProject project={project} />
      ) : (
        <EmptyState
          title={t("photos.none")}
          icon={<ImageOff className="h-16 w-16 opacity-30" />}
          actions={
            <Button
              label={t("fade.projects")}
              href="/projects"
              variant="primary"
            />
          }
        />
      )}
    </div>
  );
}

/** The folder was in the drive, and is not there now. */
function SilentDrive({ place }: { place: Place }) {
  const t = useWords();
  const again = useAtomRefresh(listingAtom(place));
  const drives = useAtomValue(drivesAtom);
  const drive = isInDrive(place.kept)
    ? findDrive(drives, kindOf(place.kept))
    : null;
  return (
    <EmptyState
      title={t("drive.couldNotOpen", { name: place.name })}
      description={t(drive?.says.silent ?? "drive.noAnswer")}
      actions={
        <>
          {drive?.isRenewed && (
            <ConnectAgain
              drive={drive}
              label={t("drive.connectNamed", { drive: drive.name })}
              onConnected={again}
            />
          )}
          <Button
            label={t("fade.tryAgain")}
            onClick={again}
            variant="primary"
          />
          <Button
            label={t("fade.projects")}
            href="/projects"
            variant="secondary"
          />
        </>
      }
      icon={<CloudOff className="h-16 w-16 opacity-30" />}
    />
  );
}

/** A project of which nothing can be shown, or that has nothing in it. */
function EmptyProject({ project }: { project: Project }) {
  const t = useWords();
  const { add, isAdding } = useAddPhotos();
  const isEmpty = project.photos.length === 0;
  return (
    <div className="flex max-w-sm flex-col items-center gap-6 p-6">
      <EmptyState
        title={t(isEmpty ? "photos.noneIn" : "photos.unreadable", {
          name: project.name,
        })}
        icon={<ImageOff className="h-16 w-16 opacity-30" />}
      />
      {isEmpty ? (
        <AddPhotos isDisabled={isAdding} onPick={(one) => void add(one)} />
      ) : (
        <div className="w-full">
          <SourceList project={project} />
        </div>
      )}
    </div>
  );
}
