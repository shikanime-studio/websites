import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { StudioPictureLoading } from "@shikanime-studio/design";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useRef } from "react";
import { useSeen } from "../../hooks/useSeen";
import { presetPictureAtom } from "../../lib/presets/preset-picture-atoms";
import { PhotoCanvas } from "../photos/PhotoCanvas";

interface PresetPictureProps {
  fileItem: FileItem;
  /** A preset, or one of the pictures without one. */
  id: string;
}

/** The open photo with a preset, drawn once it is on screen. */
export function PresetPicture({ fileItem, id }: PresetPictureProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isSeen = useSeen(ref);
  return (
    <span ref={ref} aria-hidden className="bg-muted block h-full w-full">
      {isSeen && <Picture fileItem={fileItem} id={id} />}
    </span>
  );
}

function Picture({ fileItem, id }: PresetPictureProps) {
  const drawn = useAtomValue(presetPictureAtom(fileItem, id));
  const bitmap = getOrElse(drawn, () => null);
  if (bitmap)
    return (
      <PhotoCanvas
        bitmap={bitmap}
        className="block h-full w-full object-cover"
      />
    );
  return isInitial(drawn) || drawn.waiting ? <StudioPictureLoading /> : null;
}
