import type { Drive } from "../../lib/drive/drives";
import type { DriveFolder } from "../../lib/projects/place";
import { Button } from "@astryxdesign/core/Button";
import { DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { driveFolderListAtom } from "../../lib/drive/drive-atoms";
import { FolderListing } from "./FolderListing";
import { FolderPath } from "./FolderPath";

function ChooseKey({
  list,
  onChoose,
}: {
  readonly list: ReturnType<typeof driveFolderListAtom>;
  readonly onChoose: () => Promise<void>;
}) {
  const t = useWords();
  const found = AsyncResult.getOrElse(useAtomValue(list), () => null);
  const [isPicking, setIsPicking] = useState(false);
  return (
    <Button
      variant="primary"
      label={t("drive.chooseThis")}
      isDisabled={!found || found.count === 0}
      isLoading={isPicking}
      onClick={() => {
        setIsPicking(true);
        return onChoose();
      }}
    />
  );
}

interface FolderPickerProps {
  readonly drive: Drive;
  readonly title: string;
  /** The folder to begin with. */
  readonly top: DriveFolder;
  /** What the folder is in, when that is more than one can choose from. */
  readonly above?: { readonly name: string; readonly open: () => void };
  readonly onClose: () => void;
  readonly onPick: (folder: DriveFolder) => Promise<void>;
}

/** The folders below another one, down to the one that is chosen. */
export function FolderPicker({
  drive,
  title,
  top,
  above,
  onClose,
  onPick,
}: FolderPickerProps) {
  const [path, setPath] = useState<readonly DriveFolder[]>([top]);
  const folder = path.at(-1) ?? top;
  const { kind, shared } = top;
  const list = driveFolderListAtom({ kind, shared, folder: folder.drive });

  return (
    <Layout
      header={
        <DialogHeader
          title={title}
          onOpenChange={(open) => (open ? null : onClose())}
        />
      }
      content={
        <LayoutContent>
          <div className="flex flex-col gap-4">
            <FolderPath above={above} onPath={setPath} path={path} />
            <FolderListing
              drive={drive}
              list={list}
              onOpen={({ id, name }) =>
                setPath([...path, { ...top, drive: id, name }])
              }
            />
          </div>
        </LayoutContent>
      }
      footer={
        <LayoutFooter>
          <ChooseKey
            list={list}
            onChoose={() => onPick(folder).then(onClose)}
          />
        </LayoutFooter>
      }
    />
  );
}
