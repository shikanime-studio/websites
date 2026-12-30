import type { AsyncResult } from "effect/reactivity/AsyncResult";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { Image } from "lucide-react";
import { PhotoCanvas } from "../photos/PhotoCanvas";

/** Where a small picture is not drawn yet, or can't be. */
export const NoPicture = () => (
  <Image aria-hidden className="h-4 w-4 opacity-50" />
);

interface SmallPhotoProps {
  drawn: AsyncResult<ImageBitmap | null, unknown>;
}

/** The whole of a small picture, in the middle of its place. */
export function SmallPhoto({ drawn }: SmallPhotoProps) {
  const bitmap = getOrElse(drawn, () => null);
  return bitmap ? (
    <PhotoCanvas bitmap={bitmap} className="h-full w-full object-contain" />
  ) : (
    <NoPicture />
  );
}
