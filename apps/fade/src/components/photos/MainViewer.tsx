import { IconButton } from "@astryxdesign/core/IconButton";
import { StudioLoading } from "@shikanime-studio/design";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Suspense } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { EmptyViewer } from "./EmptyViewer";
import { FileViewer } from "./FileViewer";

/** The photo to work on, and the way to the ones beside it. */
export function MainViewer() {
  const t = useWords();
  const { selectedFile, files, selectedIndex, navigateNext, navigatePrevious } =
    useGallery();

  if (files.length === 0) {
    return <EmptyViewer />;
  }

  const canGoPrevious = selectedIndex > 0;
  const canGoNext = selectedIndex < files.length - 1;

  return (
    <div className="bg-body relative flex min-h-0 min-w-0 flex-1 items-center justify-center">
      <div className="absolute left-2 z-10 max-md:portrait:hidden">
        <IconButton
          variant="ghost"
          label={t("photos.previous")}
          icon={<ChevronLeft className="h-8 w-8" />}
          isDisabled={!canGoPrevious}
          onClick={navigatePrevious}
        />
      </div>

      <div className="flex h-full min-w-0 flex-1 items-center justify-center p-2">
        <Suspense fallback={<StudioLoading size="lg" />}>
          {selectedFile ? <FileViewer fileItem={selectedFile} /> : null}
        </Suspense>
      </div>

      <div className="absolute right-2 z-10 max-md:portrait:hidden">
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
