import { StudioIconButton, StudioLoading } from "@shikanime-studio/design";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
        <StudioIconButton
          variant="ghost"
          label={t("photos.previous")}
          icon={<ChevronLeft className="h-8 w-8" />}
          isDisabled={!canGoPrevious}
          onClick={navigatePrevious}
        />
      </div>

      <div className="flex h-full min-w-0 flex-1 items-center justify-center p-2">
        <Part waiting={<StudioLoading size="lg" />}>
          {selectedFile ? <FileViewer fileItem={selectedFile} /> : null}
        </Part>
      </div>

      <div className="absolute right-2 z-10 max-md:portrait:hidden">
        <StudioIconButton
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
