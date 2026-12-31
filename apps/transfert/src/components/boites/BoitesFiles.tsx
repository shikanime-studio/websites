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

type Chosen = ReadonlyMap<string, FileEntry>;

const nothing: Chosen = new Map();

const withChoice = (chosen: Chosen, file: FileEntry, isChosen: boolean) =>
  new Map(
    isChosen
      ? [...chosen, [file.id, file] as const]
      : [...chosen].filter(([id]) => id !== file.id),
  );

interface Way {
  /** The folder that is open, as it is in the address. */
  readonly way: string;
  readonly onOpen: (way: string) => void;
}

/** The open folder, and the way up from it. */
function OpenFolder({ way, onOpen }: Way) {
  const t = useWords();
  const folders = foldersIn(way);
  const opened = AsyncResult.getOrElse(
    useAtomValue(folderAtom(way)),
    () => null,
  );
  return (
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
  );
}

interface PickProps {
  readonly files: readonly FileEntry[];
  readonly onPick: (files: readonly File[]) => void;
}

/** Brings the chosen files here, or says why that did not work. */
function useFetching({ files, onPick }: PickProps) {
  const t = useWords();
  const failure = useFailure();
  const toast = useToast();
  const [{ waiting }, fetchFiles] = useAtom(fetchFilesAtom, {
    mode: "promiseExit",
  });
  const pick = async () => {
    const exit = await fetchFiles(files);
    if (Exit.isSuccess(exit)) return onPick(exit.value);
    const own = (error: Parameters<typeof pickFailureWords>[0]) =>
      t(pickFailureWords(error));
    toast({ body: failure(exit.cause, own), type: "error" });
  };
  return { waiting, pick };
}

function PickButton(props: PickProps) {
  const t = useWords();
  const language = useLanguage();
  const { waiting, pick } = useFetching(props);
  const count = props.files.length;
  const bytes = props.files.reduce((sum, file) => sum + file.size, 0);
  const size = FileSize.format(bytes, language);
  const limit = FileSize.format(MAX_UPLOAD_SIZE, language);
  const isTooMuch = bytes > MAX_UPLOAD_SIZE || count > MaxFiles;
  return (
    <Button
      {...(isTooMuch && {
        tooltip: t("pick.tooMuch", { count: MaxFiles, limit }),
      })}
      isDisabled={count === 0 || isTooMuch}
      isLoading={waiting}
      label={count === 0 ? t("send.more") : t("pick.add", { count, size })}
      onClick={() => void pick()}
      variant="primary"
      width="100%"
    />
  );
}

/** Goes through the folders of Boites, and brings the chosen files here. */
export function BoitesFiles({
  way,
  onOpen,
  onPick,
}: Pick<PickProps, "onPick"> & Way) {
  // They stay chosen in another folder.
  const [chosen, setChosen] = useState<Chosen>(nothing);
  return (
    <div className="flex flex-col gap-4">
      <OpenFolder onOpen={onOpen} way={way} />
      <FolderFiles
        chosen={chosen}
        onChoose={(file, isChosen) =>
          setChosen((current) => withChoice(current, file, isChosen))
        }
        onOpen={(id) => onOpen(wayTo([...foldersIn(way), id]))}
        way={way}
      />
      <PickButton files={[...chosen.values()]} onPick={onPick} />
    </div>
  );
}
