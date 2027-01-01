import type { DragEvent } from "react";
import type { Added } from "../../lib/ask/chat";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { addedAtom, addPicturesAtom } from "../../lib/ask/adding-atoms";
import { seesPicturesAtom } from "../../lib/ask/ask-model";

const hasFiles = ({ dataTransfer }: DragEvent) =>
  dataTransfer.types.includes("Files");

/** The images for the next ask: picked, pasted, or dropped on the chat. */
export function useAddingImages() {
  const canSee = useAtomValue(seesPicturesAtom(useLanguage()));
  const [added, setAdded] = useAtom(addedAtom);
  const [adding, add] = useAtom(addPicturesAtom);
  const addFiles = (files: ReadonlyArray<File>) => {
    if (canSee && files.length > 0) add(files);
  };
  return {
    canSee,
    /** A model that can't see gets none, also of those added before. */
    added: canSee ? added : [],
    adding,
    addFiles,
    remove: (id: string) => setAdded(added.filter((one) => one.id !== id)),
    /** Hands them over, so that the next ask begins without. */
    take: (): ReadonlyArray<Added> => {
      setAdded([]);
      return canSee ? added : [];
    },
    /** For what they can be dropped on. Otherwise the browser opens them. */
    dropping: {
      onDragOver: (event: DragEvent) => {
        if (hasFiles(event)) event.preventDefault();
      },
      onDrop: (event: DragEvent) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        addFiles([...event.dataTransfer.files]);
      },
    },
  };
}

export type AddingImages = ReturnType<typeof useAddingImages>;
