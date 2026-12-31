import type { Entry } from "@shikanime-studio/vfs";
import type { SharedFolder } from "../../lib/sharing/files-atoms";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { FileSize } from "@shikanime-studio/std";
import { Link } from "@tanstack/react-router";
import { Download, File, FolderClosed, Trash2 } from "lucide-react";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import {
  downloadSharedAtom,
  removeSharedAtom,
} from "../../lib/sharing/files-atoms";

/** A file, or a folder that opens. What others added can't be removed. */
export function SharedFileRow({
  canAdd,
  entry,
  where,
}: {
  readonly canAdd: boolean;
  readonly entry: Entry;
  readonly where: SharedFolder;
}) {
  const t = useWords();
  const language = useLanguage();
  const download = useAtomSet(downloadSharedAtom, { mode: "promiseExit" });
  const remove = useAtomSet(removeSharedAtom, { mode: "promiseExit" });
  const { change, isChanging } = useChange();
  const [isAsking, setIsAsking] = useState(false);
  const { id, name } = entry;
  const refusals = {
    Denied: "sharing.notYours",
    Unavailable: "shared.silent",
  } as const;
  return (
    <li className="border-border flex items-center gap-3 border-t py-2 first:border-t-0">
      {entry.kind === "folder" ? (
        <FolderClosed aria-hidden className="shrink-0" size={16} />
      ) : (
        <File aria-hidden className="shrink-0" size={16} />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {entry.kind === "folder" ? (
          <Link
            className="truncate text-sm"
            params={{ project: where.project }}
            resetScroll={false}
            search={{ folder: id }}
            to="/shared/$project"
          >
            {name}
          </Link>
        ) : (
          <>
            <Text maxLines={1} size="sm">
              {name}
            </Text>
            <Text color="secondary" size="sm">
              {FileSize.format(entry.size, formattingTag[language])}
            </Text>
          </>
        )}
      </div>
      {entry.kind === "file" && (
        <StudioIconButton
          icon={<Download size={16} />}
          isDisabled={isChanging}
          label={t("sharing.download", { name })}
          onClick={() =>
            void change(
              () => download({ project: where.project, file: entry }),
              refusals,
            )
          }
          size="sm"
          variant="ghost"
        />
      )}
      <StudioIconButton
        icon={<Trash2 size={16} />}
        isDisabled={!canAdd || entry.isLocked === true || isChanging}
        label={t("sharing.deleteFile", { name })}
        onClick={() => setIsAsking(true)}
        size="sm"
        variant="ghost"
      />
      <AlertDialog
        actionLabel={t("sharing.remove")}
        description={t("sharing.deleteFileBody")}
        isActionLoading={isChanging}
        isOpen={isAsking}
        onAction={async () => {
          await change(() => remove({ ...where, id }), refusals);
          setIsAsking(false);
        }}
        onOpenChange={setIsAsking}
        title={t("sharing.deleteFile", { name })}
      />
    </li>
  );
}
