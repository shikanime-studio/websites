import type { Failure } from "../../lib/failures";
import type { FileItem } from "../../lib/photos/fs";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { chosenFilesAtom } from "../../lib/photos/chosen-atoms";
import { removePhotoAtom } from "../../lib/photos/gallery-atoms";
import {
  openedProjectAtom,
  removeFromProjectAtom,
} from "../../lib/projects/project-atoms";
import { openPlaceAtom } from "../../lib/ui-atoms";

/** Takes photos away: out of the project, or a copy out of the browser. */
export function RemovePhoto({ fileItem }: { fileItem: FileItem }) {
  const isOwn = useAtomValue(openPlaceAtom)?.isOwn ?? false;
  const project = useAtomValue(openedProjectAtom);
  if (project) return <RemoveFromProject fileItem={fileItem} />;
  return isOwn ? <RemoveCopy fileItem={fileItem} /> : null;
}

function RemoveFromProject({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const chosen = useAtomValue(chosenFilesAtom);
  const [removing, remove] = useAtom(removeFromProjectAtom, {
    mode: "promiseExit",
  });
  const items = chosen.length > 0 ? chosen : [fileItem];
  const isOne = items.length === 1;
  return (
    <Remove
      label={
        isOne ? t("remove.one") : t("remove.many", { count: items.length })
      }
      description={t(isOne ? "remove.oneWhy" : "remove.manyWhy")}
      isLoading={removing.waiting}
      onRemove={() => remove(items)}
      title={
        isOne
          ? t("remove.oneTitle", { name: fileItem.name })
          : t("remove.manyTitle", { count: items.length })
      }
    />
  );
}

/** A file in a folder of the user is never Fade's to delete. */
function RemoveCopy({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const [removing, remove] = useAtom(removePhotoAtom, { mode: "promiseExit" });
  return (
    <Remove
      label={t("remove.copy")}
      description={t("remove.copyWhy")}
      isLoading={removing.waiting}
      onRemove={() => remove(fileItem)}
      title={t("remove.oneTitle", { name: fileItem.name })}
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
  readonly onRemove: () => Promise<Exit.Exit<unknown, Failure>>;
}) {
  const t = useWords();
  const why = useWhy();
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
        actionLabel={t("remove")}
        description={description}
        isActionLoading={isLoading}
        isOpen={isAsking}
        onAction={async () => {
          const exit = await onRemove();
          setIsAsking(false);
          if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
            toast({ body: why(exit.cause, t("remove.failed")), type: "error" });
          }
        }}
        onOpenChange={setIsAsking}
        title={title}
      />
    </>
  );
}
