import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { storedCropAtom } from "../../lib/crop/stored-crop-atoms";

/** It fills the square, but a cropped photo shows all that is left of it. */
export const usePhotoFit = (fileItem: FileItem) =>
  useAtomValue(storedCropAtom(fileItem)) ? "object-contain" : "object-cover";
