import type { ReactNode } from "react";
import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Image } from "lucide-react";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";
import { stepPreviewAtom } from "../../lib/photos/step-preview-atoms";
import { PhotoCanvas } from "../photos/PhotoCanvas";

const Blank = () => <Image aria-hidden className="h-4 w-4 opacity-50" />;

/** The photo with every step up to this one, and a mark in its corner. */
export function StepPreview({
  id,
  children,
}: {
  id: string;
  children?: ReactNode;
}) {
  const item = useAtomValue(selectedItemAtom);
  return (
    <span
      data-step-preview
      className="relative flex h-full w-12 shrink-0 items-center justify-center bg-black text-white"
    >
      {item ? <Drawn item={item} id={id} /> : <Blank />}
      {children && (
        <span className="absolute right-0 bottom-0 origin-bottom-right scale-50">
          {children}
        </span>
      )}
    </span>
  );
}

function Drawn({ item, id }: { item: FileItem; id: string }) {
  const bitmap = AsyncResult.getOrElse(
    useAtomValue(stepPreviewAtom(item, id)),
    () => null,
  );
  if (!bitmap) return <Blank />;
  return (
    <PhotoCanvas bitmap={bitmap} className="h-full w-full object-contain" />
  );
}
