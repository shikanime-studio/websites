import type { FileEntry } from "@shikanime-studio/vfs";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FileSize } from "@shikanime-studio/std";
import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { folderAtom, foldersIn, wayTo } from "../../lib/boites/picking";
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
  readonly onPick: (files: readonly FileEntry[]) => void;
}

function PickButton({ files, onPick }: PickProps) {
  const t = useWords();
  const language = useLanguage();
  const count = files.length;
  const bytes = files.reduce((sum, file) => sum + file.size, 0);
  const size = FileSize.format(bytes, language);
  const isTooMuch = count > MaxFiles;
  return (
    <Button
      {...(isTooMuch && { tooltip: t("pick.tooMuch", { count: MaxFiles }) })}
      isDisabled={count === 0 || isTooMuch}
      label={count === 0 ? t("send.more") : t("pick.add", { count, size })}
      onClick={() => onPick(files)}
      variant="primary"
      width="100%"
    />
  );
}

/** Goes through the folders of Boites, to choose files that stay there. */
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
