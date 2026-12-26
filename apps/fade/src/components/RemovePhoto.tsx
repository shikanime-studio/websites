import type { FileItem } from "../lib/fs";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { removePhotoAtom } from "../lib/gallery-atoms";
import { openPlaceAtom } from "../lib/ui-atoms";

/**
 * Takes a copy out of the browser's storage. A file in a folder of the user is
 * never Fade's to delete.
 */
export function RemovePhoto({ fileItem }: { fileItem: FileItem }) {
  const isOwn = useAtomValue(openPlaceAtom)?.isOwn ?? false;
  const [isAsking, setIsAsking] = useState(false);
  const [removing, remove] = useAtom(removePhotoAtom, { mode: "promiseExit" });
  const toast = useToast();
  if (!isOwn) return null;

  return (
    <>
      <Button
        label="Remove from this browser"
        onClick={() => setIsAsking(true)}
        size="sm"
        variant="secondary"
        width="100%"
      />
      <AlertDialog
        actionLabel="Remove"
        description="This is Fade's copy. The photo you chose it from stays where it is."
        isActionLoading={removing.waiting}
        isOpen={isAsking}
        onAction={async () => {
          const exit = await remove(fileItem);
          setIsAsking(false);
          if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
            toast({ body: "The photo could not be removed.", type: "error" });
          }
        }}
        onOpenChange={setIsAsking}
        title={`Remove ${fileItem.name}?`}
      />
    </>
  );
}
