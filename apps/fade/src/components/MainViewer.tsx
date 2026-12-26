import type { FileItem } from "../lib/fs";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Spinner } from "@astryxdesign/core/Spinner";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { Suspense } from "react";
import { useGallery } from "../hooks/useGallery";
import { useLastFolder } from "../hooks/useLastFolder";
import { FileViewer } from "./FileViewer";
import { PhotoViewer } from "./PhotoViewer";
import { ReopenFolder } from "./ReopenFolder";

export function MainViewer() {
  const { selectedFile, files, selectedIndex, navigateNext, navigatePrevious } =
    useGallery();

  if (files.length === 0) {
    return <EmptyMainViewer />;
  }

  const canGoPrevious = selectedIndex > 0;
  const canGoNext = selectedIndex < files.length - 1;

  return (
    <div className="bg-body relative flex min-w-0 flex-1 items-center justify-center">
      <div className="absolute left-4 z-10">
        <IconButton
          variant="ghost"
          label="Previous file"
          icon={<ChevronLeft className="h-8 w-8" />}
          isDisabled={!canGoPrevious}
          onClick={navigatePrevious}
        />
      </div>

      <div className="flex h-full min-w-0 flex-1 items-center justify-center p-6">
        <Suspense fallback={<Spinner size="lg" />}>
          {selectedFile ? <MainViewerContent fileItem={selectedFile} /> : null}
        </Suspense>
      </div>

      <div className="absolute right-4 z-10">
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
  return (
    <div className="bg-surface/50 relative flex min-w-0 flex-1 items-center justify-center">
      {last ? (
        <ReopenFolder {...last} />
      ) : (
        <EmptyState
          title="No files loaded"
          description='Click "Open Folder" to select a directory'
          icon={<ImageOff className="h-16 w-16 opacity-30" />}
        />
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
