import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useRoom } from "../../hooks/photos/useRoom";
import { useWords } from "../../i18n/messages";
import { whyPlain } from "../../lib/photos/draw-reason";
import { drawingAtom } from "../../lib/photos/photo-atoms";
import { PhotoTrouble } from "../troubles/PhotoTrouble";
import { EditedPhoto } from "./EditedPhoto";
import { PlainPhoto } from "./PlainPhoto";
import { StillDrawing } from "./StillDrawing";
import { WholeWindow } from "./WholeWindow";

/** A photo of any format, drawn with its edits. */
export function PhotoViewer({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const drawing = useAtomValue(drawingAtom(fileItem));
  const drawn = AsyncResult.isSuccess(drawing) ? drawing.value : null;
  return (
    <div
      ref={useRoom()}
      // The one that looks like the file follows.
      data-rough={drawn?.isRough || undefined}
      className="flex h-full w-full min-w-0 items-center justify-center"
    >
      {AsyncResult.match(drawing, {
        onInitial: () => (
          <StudioLoading label={t("photos.loading")} size="lg" />
        ),
        onFailure: ({ cause }) => (
          <PlainPhoto
            fileItem={fileItem}
            why={t(...whyPlain(Cause.squash(cause)))}
          />
        ),
        onSuccess: ({ value }) => (
          <>
            <PhotoTrouble fileItem={fileItem} />
            <EditedPhoto fileItem={fileItem} bitmap={value.bitmap} />
            <StillDrawing fileItem={fileItem} />
          </>
        ),
      })}
      {!AsyncResult.isFailure(drawing) && (
        <WholeWindow fileItem={fileItem} bitmap={drawn?.bitmap ?? null} />
      )}
    </div>
  );
}
