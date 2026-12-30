import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import { useEffect, useEffectEvent, useState } from "react";
import { droppedFiles } from "../lib/dropped-files";

const hasFiles = (event: DragEvent) =>
  event.dataTransfer?.types.includes("Files") ?? false;

/**
 * Takes files that are dropped anywhere on the page, where the browser would
 * leave it to open them. Answers whether some are held over it.
 */
export function useDroppedFiles(
  onDrop: (files: readonly File[]) => void,
): boolean {
  const [isOver, setIsOver] = useState(false);
  const take = useEffectEvent((event: DragEvent) => {
    if (!event.dataTransfer || !hasFiles(event)) return;
    event.preventDefault();
    setIsOver(false);
    // One more than a link holds, so that it can say that these are too many.
    droppedFiles(event.dataTransfer, MaxFiles + 1)
      .then(onDrop)
      .catch(console.error);
  });
  useEffect(() => {
    const over = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setIsOver(true);
    };
    const leave = (event: DragEvent) => {
      // It also leaves each part of the page for the next.
      if (event.relatedTarget === null) setIsOver(false);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", take);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", take);
    };
  }, []);
  return isOver;
}
