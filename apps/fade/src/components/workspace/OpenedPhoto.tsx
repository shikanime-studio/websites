import { Button } from "@astryxdesign/core/Button";
import { ArrowLeft } from "lucide-react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { Filmstrip } from "../photos/Filmstrip";
import { RateControls } from "../ratings/RateControls";
import { PhotosTrouble } from "../troubles/PhotosTrouble";
import { OnePhoto } from "./OnePhoto";
import { UndoButtons } from "./UndoButtons";

/**
 * One photo, under the way back: to all of them, and of its edits. The others
 * are below it.
 */
export function OpenedPhoto() {
  const isPhone = useIsPhone();
  return (
    <>
      <BackToAll />
      <OnePhoto />
      {/* A phone has them with the presets, over its tools. */}
      {!isPhone && (
        <div className="border-border flex h-22 shrink-0 border-t">
          <Filmstrip />
        </div>
      )}
    </>
  );
}

function BackToAll() {
  const t = useWords();
  const { show } = useWorkspace();
  const { files, selectedIndex } = useGallery();
  if (files.length === 0) return null;
  return (
    <div className="bg-surface border-border flex shrink-0 items-center gap-3 border-b px-2 max-md:gap-1 py-1">
      <Button
        icon={<ArrowLeft aria-hidden className="h-4 w-4" />}
        label={t("photos.all")}
        onClick={() => show("all")}
        size="sm"
        variant="ghost"
      />
      <span className="text-sm leading-tight tabular-nums max-md:ml-auto max-md:text-end">
        {t("photos.at", { at: selectedIndex + 1, count: files.length })}
      </span>
      <PhotosTrouble />
      <div className="flex shrink-0">
        <UndoButtons />
      </div>
      {/* A phone has the stars with the ticked photos. */}
      <div className="ml-auto max-md:hidden">
        <RateControls />
      </div>
    </div>
  );
}
