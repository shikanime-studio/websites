import type { FileItem } from "../../lib/photos/fs";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import {
  isBeingDrawnAtom,
  isStillDrawingAtom,
} from "../../lib/photos/drawing-atoms";

/** A ring in the corner while the photo doesn't show its last edits yet. */
export function StillDrawing({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const isDrawing = useAtomValue(isStillDrawingAtom(fileItem));
  const isBeingDrawn = useAtomValue(isBeingDrawnAtom(fileItem));
  return (
    <div
      role="status"
      data-drawing={isBeingDrawn || undefined}
      className="pointer-events-none absolute top-2 right-2"
    >
      {isDrawing && (
        <div className="bg-surface border-border flex animate-[studio-arrive_var(--duration-medium-min)_var(--ease-standard)_0.2s_backwards] border p-2">
          <Spinner aria-label={t("photos.drawing")} size="sm" />
        </div>
      )}
    </div>
  );
}
