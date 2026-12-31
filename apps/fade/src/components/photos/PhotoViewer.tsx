import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { whyPlain } from "../../lib/photos/draw-reason";
import { drawingAtom } from "../../lib/photos/photo-atoms";
import { LesserPhoto } from "../attention/LesserPhoto";
import { EditedPhoto } from "./EditedPhoto";
import { PlainPhoto } from "./PlainPhoto";
import { StillDrawing } from "./StillDrawing";
import { WholeWindow } from "./WholeWindow";

/** A photo of any format, drawn with its edits. */
export function PhotoViewer({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const drawing = useAtomValue(drawingAtom(fileItem));
  const bitmap = AsyncResult.isSuccess(drawing) ? drawing.value.bitmap : null;
  const shortfall = AsyncResult.isSuccess(drawing)
    ? drawing.value.shortfall
    : undefined;
  return (
    <>
      {shortfall && <LesserPhoto name={fileItem.name} shortfall={shortfall} />}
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
            <EditedPhoto fileItem={fileItem} bitmap={value.bitmap} />
            <StillDrawing fileItem={fileItem} />
          </>
        ),
      })}
      {!AsyncResult.isFailure(drawing) && (
        <WholeWindow fileItem={fileItem} bitmap={bitmap} />
      )}
    </>
  );
}
