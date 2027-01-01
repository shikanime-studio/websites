/* eslint-disable a11y/press-plain --
   What scrolls has to take the keyboard, and no role says "a photo to move". */
import type { KeyboardEvent } from "react";
import type { FileItem } from "../../lib/photos/fs";
import type { PhotoTool } from "../../lib/photos/tool-atom";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useHandKeys } from "../../hooks/photos/useHandKeys";
import { usePhotoPointers } from "../../hooks/photos/usePhotoPointers";
import { usePhotoTool } from "../../hooks/photos/usePhotoTool";
import { useStage } from "../../hooks/photos/useStage";
import { useWords } from "../../i18n/messages";
import { keyOf } from "../../lib/photos/gestures";
import { photoToolAtom } from "../../lib/photos/tool-atom";
import {
  closeUpAtom,
  isEnlargedAtom,
  shownSizeAtom,
  zoomActionAtom,
} from "../../lib/photos/zoom-atoms";
import { isEditingAtom } from "../../lib/workspace/workspace-atoms";
import { PullStrip } from "../pull/PullStrip";
import { WatermarkOnPhoto } from "../watermark/WatermarkOnPhoto";
import { CloseUp } from "./CloseUp";
import { PartialEditsNotice } from "./PartialEditsNotice";
import { PhotoCanvas } from "./PhotoCanvas";
import { ToolMarks } from "./ToolMarks";
import { ZoomControls } from "./ZoomControls";

interface ZoomablePhotoProps {
  fileItem: FileItem;
  /** All of the photo, as large as the window. */
  bitmap: ImageBitmap;
  onDoubleClick: () => void;
}

/** What the pointer looks like. A ring shows where the others are. */
const cursors: Readonly<Record<PhotoTool, string>> = {
  hand: "cursor-grab active:cursor-grabbing",
  heal: "cursor-none",
  reshape: "cursor-none",
  paint: "cursor-none",
  pick: "cursor-crosshair",
  // It draws a cursor of its own while it is held.
  pull: "cursor-crosshair active:cursor-none",
};

/** Where there is something to select, the pointer is an arrow. */
const cursorOf = (tool: PhotoTool | null, isEditing: boolean) =>
  tool === null && isEditing
    ? "cursor-default active:cursor-grabbing"
    : cursors[tool ?? "hand"];

/** The photo, to look at as a whole or up close. */
export function ZoomablePhoto({
  fileItem,
  bitmap,
  onDoubleClick,
}: ZoomablePhotoProps) {
  const t = useWords();
  const stageRef = useStage();
  useHandKeys(stageRef);
  const zoom = useAtomSet(zoomActionAtom);
  const isClose = useAtomValue(closeUpAtom) !== null;
  const pointers = usePhotoPointers(usePhotoTool(isClose));
  const tool = useAtomValue(photoToolAtom);
  const cursor = cursorOf(tool, useAtomValue(isEditingAtom));
  const isEnlarged = useAtomValue(isEnlargedAtom);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = isEnlarged && keyOf(event.key, event.currentTarget);
    if (!move) return;
    // Otherwise it would also go to another photo.
    event.preventDefault();
    zoom(move);
  };

  return (
    <div className="relative h-full w-full">
      <div
        ref={stageRef}
        role="group"
        aria-label={t(isEnlarged ? "photos.viewClose" : "photos.view")}
        tabIndex={isEnlarged ? 0 : -1}
        className={`relative flex h-full w-full touch-none items-center justify-center ${isClose ? "overflow-hidden" : ""} ${cursor}`}
        {...pointers}
        onKeyDown={onKeyDown}
        onDoubleClick={tool ? undefined : onDoubleClick}
      >
        {isClose ? (
          <CloseUp fileItem={fileItem} bitmap={bitmap} />
        ) : (
          <Whole label={fileItem.name} bitmap={bitmap} />
        )}
        <ToolMarks bitmap={bitmap} />
        <WatermarkOnPhoto />
      </div>
      <PartialEditsNotice />
      <PullStrip />
      <ZoomControls />
    </div>
  );
}

function Whole({ label, bitmap }: { label: string; bitmap: ImageBitmap }) {
  return (
    <PhotoCanvas
      bitmap={bitmap}
      label={label}
      className="animate-fade-in max-h-full max-w-full object-contain"
      // So that it stays as large while it is drawn for another size.
      style={useAtomValue(shownSizeAtom) ?? {}}
    />
  );
}
