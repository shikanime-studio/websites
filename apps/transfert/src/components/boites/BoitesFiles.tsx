import type { FileEntry } from "@shikanime-studio/vfs";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { FileSize } from "@shikanime-studio/std";
import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import { Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import {
  fetchFilesAtom,
  folderAtom,
  foldersIn,
  pickFailureWords,
  wayTo,
} from "../../lib/boites/picking";
import { MAX_UPLOAD_SIZE } from "../../lib/transfert";
import { FolderFiles } from "./FolderFiles";

const nothing: ReadonlyMap<string, FileEntry> = new Map();

/** Goes through the folders of Boites, and brings the chosen files here. */
export function BoitesFiles({
  way,
  onOpen,
  onPick,
}: {
  /** The folder that is open, as it is in the address. */
  readonly way: string;
  readonly onOpen: (way: string) => void;
  readonly onPick: (files: readonly File[]) => void;
}) {
  const t = useWords();
  const language = useLanguage();
  const failure = useFailure();
  const toast = useToast();
  // They stay chosen in another folder.
  const [chosen, setChosen] = useState(nothing);
  const [fetching, fetchFiles] = useAtom(fetchFilesAtom, {
    mode: "promiseExit",
  });
  const folders = foldersIn(way);
  const opened = AsyncResult.getOrElse(
    useAtomValue(folderAtom(way)),
    () => null,
  );
  const files = [...chosen.values()];
  const size = files.reduce((sum, file) => sum + file.size, 0);
  const isTooMuch = size > MAX_UPLOAD_SIZE || files.length > MaxFiles;

  const pick = async () => {
    const exit = await fetchFiles(files);
    if (Exit.isSuccess(exit)) return onPick(exit.value);
    const own = (error: Parameters<typeof pickFailureWords>[0]) =>
      t(pickFailureWords(error));
    toast({ body: failure(exit.cause, own), type: "error" });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-8 items-center gap-2">
        <StudioIconButton
          icon={<ArrowLeft aria-hidden className="size-4" />}
          isDisabled={folders.length === 0}
          label={t("pick.up")}
          onClick={() => onOpen(wayTo(folders.slice(0, -1)))}
          size="sm"
          variant="ghost"
        />
        <span className="truncate text-sm">
          {folders.length === 0 ? t("pick.all") : opened?.name}
        </span>
      </div>
      <FolderFiles
        chosen={chosen}
        onChoose={(file, isChosen) =>
          setChosen((current) => {
            const next = new Map(current);
            if (isChosen) next.set(file.id, file);
            else next.delete(file.id);
            return next;
          })
        }
        onOpen={(id) => onOpen(wayTo([...folders, id]))}
        way={way}
      />
      <Button
        {...(isTooMuch && {
          tooltip: t("pick.tooMuch", {
            count: MaxFiles,
            limit: FileSize.format(MAX_UPLOAD_SIZE, language),
          }),
        })}
        isDisabled={files.length === 0 || isTooMuch}
        isLoading={fetching.waiting}
        label={
          files.length === 0
            ? t("send.more")
            : t("pick.add", {
                count: files.length,
                size: FileSize.format(size, language),
              })
        }
        onClick={() => void pick()}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
