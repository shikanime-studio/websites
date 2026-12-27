import type { FileItem } from "../lib/fs";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { chosenFilesAtom } from "../lib/copied-atoms";
import { removePhotoAtom } from "../lib/gallery-atoms";
import { openedProjectAtom, removeFromProjectAtom } from "../lib/project-atoms";
import { openPlaceAtom } from "../lib/ui-atoms";

/** Takes photos away: out of the project, or a copy out of the browser. */
export function RemovePhoto({ fileItem }: { fileItem: FileItem }) {
  const isOwn = useAtomValue(openPlaceAtom)?.isOwn ?? false;
  const project = useAtomValue(openedProjectAtom);
  if (project) return <RemoveFromProject fileItem={fileItem} />;
  return isOwn ? <RemoveCopy fileItem={fileItem} /> : null;
}

function RemoveFromProject({ fileItem }: { fileItem: FileItem }) {
  const chosen = useAtomValue(chosenFilesAtom);
  const [removing, remove] = useAtom(removeFromProjectAtom, {
    mode: "promiseExit",
  });
  const items = chosen.length > 0 ? chosen : [fileItem];
  const isOne = items.length === 1;
  return (
    <Remove
      label={
        isOne
          ? "Remove from project"
          : `Remove ${items.length} photos from project`
      }
      description={
        isOne
          ? "Its edits in this project are deleted for good. The photo you chose stays where it is."
          : "Their edits in this project are deleted for good. The photos you chose stay where they are."
      }
      isLoading={removing.waiting}
      onRemove={() => remove(items)}
      title={
        isOne ? `Remove ${fileItem.name}?` : `Remove ${items.length} photos?`
      }
    />
  );
}

/** A file in a folder of the user is never Fade's to delete. */
function RemoveCopy({ fileItem }: { fileItem: FileItem }) {
  const [removing, remove] = useAtom(removePhotoAtom, { mode: "promiseExit" });
  return (
    <Remove
      label="Remove from this browser"
      description="This is Fade's copy. The photo you chose it from stays where it is."
      isLoading={removing.waiting}
      onRemove={() => remove(fileItem)}
      title={`Remove ${fileItem.name}?`}
    />
  );
}

function Remove({
  label,
  title,
  description,
  isLoading,
  onRemove,
}: {
  readonly label: string;
  readonly title: string;
  readonly description: string;
  readonly isLoading: boolean;
  readonly onRemove: () => Promise<Exit.Exit<unknown, unknown>>;
}) {
  const [isAsking, setIsAsking] = useState(false);
  const toast = useToast();
  return (
    <>
      <Button
        label={label}
        onClick={() => setIsAsking(true)}
        size="sm"
        variant="secondary"
        width="100%"
      />
      <AlertDialog
        actionLabel="Remove"
        description={description}
        isActionLoading={isLoading}
        isOpen={isAsking}
        onAction={async () => {
          const exit = await onRemove();
          setIsAsking(false);
          if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
            toast({ body: "The photo could not be removed.", type: "error" });
          }
        }}
        onOpenChange={setIsAsking}
        title={title}
      />
    </>
  );
}
