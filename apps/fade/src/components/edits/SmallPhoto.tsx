import type { AsyncResult } from "effect/reactivity/AsyncResult";
import { StudioPictureLoading } from "@shikanime-studio/design";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { Image } from "lucide-react";
import { PhotoCanvas } from "../photos/PhotoCanvas";

/** Where there is no photo, or a small picture of it can't be drawn. */
export const NoPicture = () => (
  <Image aria-hidden className="h-4 w-4 opacity-50" />
);

interface SmallPhotoProps {
  drawn: AsyncResult<ImageBitmap | null, unknown>;
  /** Whether it fills its place, or all of it shows there. */
  fit?: "object-contain" | "object-cover";
}

/** A small picture, in the middle of its place. */
export function SmallPhoto({ drawn, fit = "object-contain" }: SmallPhotoProps) {
  const bitmap = getOrElse(drawn, () => null);
  if (bitmap)
    return <PhotoCanvas bitmap={bitmap} className={`h-full w-full ${fit}`} />;
  // Nothing is also what comes of a photo whose edits aren't read yet.
  return isInitial(drawn) || drawn.waiting ? (
    <StudioPictureLoading />
  ) : (
    <NoPicture />
  );
}
