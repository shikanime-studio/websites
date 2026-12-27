import type { FileItem } from "../lib/fs";
import type { Place } from "../lib/place";
import type { Project } from "../lib/projects";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { ChevronLeft, ChevronRight, CloudOff, ImageOff } from "lucide-react";
import { Suspense } from "react";
import { useAddPhotos } from "../hooks/useAddPhotos";
import { useGallery } from "../hooks/useGallery";
import { useLastFolder } from "../hooks/useLastFolder";
import { silentPlaceAtom } from "../lib/gallery-atoms";
import { listingAtom } from "../lib/photo-atoms";
import { isInDrive, kindOf } from "../lib/place";
import { openedProjectAtom } from "../lib/project-atoms";
import { AddPhotos } from "./AddPhotos";
import { ConnectGoogle } from "./ConnectGoogle";
import { FileViewer } from "./FileViewer";
import { PhotoViewer } from "./PhotoViewer";
import { ReopenFolder } from "./ReopenFolder";
import { SourceList } from "./SourceList";

export function MainViewer() {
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
          label="Previous file"
          icon={<ChevronLeft className="h-8 w-8" />}
          isDisabled={!canGoPrevious}
          onClick={navigatePrevious}
        />
      </div>

      <div className="flex h-full min-w-0 flex-1 items-center justify-center p-6 max-md:portrait:p-2">
        <Suspense fallback={<Spinner size="lg" />}>
          {selectedFile ? <MainViewerContent fileItem={selectedFile} /> : null}
        </Suspense>
      </div>

      <div className="absolute right-4 z-10 max-md:portrait:hidden">
        <IconButton
          variant="ghost"
          label="Next file"
          icon={<ChevronRight className="h-8 w-8" />}
          isDisabled={!canGoNext}
          onClick={navigateNext}
        />
      </div>
    </div>
  );
}

function EmptyMainViewer() {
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
          title="No files loaded"
          icon={<ImageOff className="h-16 w-16 opacity-30" />}
          actions={
            <Button label="Projects" href="/projects" variant="primary" />
          }
        />
      )}
    </div>
  );
}

/** The folder was in the drive, and is not there now. */
function SilentDrive({ place }: { place: Place }) {
  const again = useAtomRefresh(listingAtom(place));
  const kind = isInDrive(place.kept) ? kindOf(place.kept) : "studio";
  return (
    <EmptyState
      title={`Fade could not open “${place.name}”`}
      description={
        kind === "google"
          ? "Google Drive needs you to connect again on each visit."
          : "Check your connection, and that you are signed in to Transfert."
      }
      actions={
        <>
          {kind === "google" && (
            <ConnectGoogle
              label="Connect to Google Drive"
              onConnected={again}
            />
          )}
          <Button label="Try again" onClick={again} variant="primary" />
          <Button label="Projects" href="/projects" variant="secondary" />
        </>
      }
      icon={<CloudOff className="h-16 w-16 opacity-30" />}
    />
  );
}

/** A project of which nothing can be shown, or that has nothing in it. */
function EmptyProject({ project }: { project: Project }) {
  const { add, isAdding } = useAddPhotos();
  const isEmpty = project.photos.length === 0;
  return (
    <div className="flex max-w-sm flex-col items-center gap-6 p-6">
      <EmptyState
        title={
          isEmpty
            ? `There are no photos in “${project.name}”`
            : `The photos of “${project.name}” can't be read now`
        }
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

interface MainViewerContentProps {
  fileItem: FileItem;
}

function MainViewerContent({ fileItem }: MainViewerContentProps) {
  return fileItem.mimeType?.startsWith("image/") ? (
    <PhotoViewer fileItem={fileItem} />
  ) : (
    <FileViewer fileItem={fileItem} />
  );
}
