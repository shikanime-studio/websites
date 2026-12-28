import type { Drive } from "../../lib/drive/drives";
import type { DriveFolder } from "../../lib/projects/place";
import { Banner } from "@astryxdesign/core/Banner";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Root } from "@shikanime-studio/vfs/drive";
import { Cause, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ChevronRight, FolderClosed } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import {
  connectedDriveAtom,
  driveFolderListAtom,
} from "../../lib/drive/drive-atoms";
import { ConnectAgain } from "./ConnectAgain";

interface DriveBrowserProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onPick: (folder: DriveFolder) => Promise<void>;
}

/** Looks for a folder of the drive. */
export function DriveBrowser({ isOpen, onClose, onPick }: DriveBrowserProps) {
  const t = useWords();
  const drive = useAtomValue(connectedDriveAtom);
  return (
    <Dialog
      aria-label={t("add.drive")}
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
    >
      {isOpen && drive && (
        <Folders
          drive={drive}
          onClose={onClose}
          onPick={onPick}
          title={t("add.drive")}
          top={{ drive: Root, kind: drive.id, name: drive.name }}
        />
      )}
    </Dialog>
  );
}

/** As it is on each visit to some drives, so it is no error. */
const isDenied = (cause: Cause.Cause<unknown>) =>
  Predicate.isTagged(Cause.squash(cause), "Denied");

interface FoldersProps extends Omit<DriveBrowserProps, "isOpen"> {
  readonly drive: Drive;
  readonly title: string;
  /** The folder to begin with. */
  readonly top: DriveFolder;
  /** What the folder is in, when that is more than one can choose from. */
  readonly above?: { readonly name: string; readonly open: () => void };
}

/** The folders below another one, down to the one that is chosen. */
export function Folders(props: FoldersProps) {
  const { drive, title, top, above, onClose, onPick } = props;
  const t = useWords();
  const { name: driveName, says } = drive;
  const [path, setPath] = useState<readonly DriveFolder[]>([top]);
  const folder = path.at(-1)!;
  const { kind, shared } = top;
  const list = driveFolderListAtom({ kind, shared, folder: folder.drive });
  const listing = useAtomValue(list);
  const again = useAtomRefresh(list);
  const [isPicking, setIsPicking] = useState(false);
  const found = AsyncResult.getOrElse(listing, () => null);
  const isLocked =
    drive.isRenewed &&
    AsyncResult.isFailure(listing) &&
    isDenied(listing.cause);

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
            <Breadcrumbs>
              {above && (
                <BreadcrumbItem onClick={above.open}>
                  {above.name}
                </BreadcrumbItem>
              )}
              {path.map(({ drive, name }, index) => (
                <BreadcrumbItem
                  key={drive}
                  isCurrent={index === path.length - 1}
                  onClick={() => setPath(path.slice(0, index + 1))}
                >
                  {name}
                </BreadcrumbItem>
              ))}
            </Breadcrumbs>
            {isLocked ? (
              <>
                <Text>{t(says.signedOut)}</Text>
                <ConnectAgain
                  drive={drive}
                  label={t("drive.connectNamed", { drive: driveName })}
                />
              </>
            ) : AsyncResult.isFailure(listing) && !listing.waiting ? (
              <Banner
                status="error"
                title={t("drive.notListed", { drive: driveName })}
                endContent={
                  <Button
                    label={t("fade.tryAgain")}
                    onClick={again}
                    size="sm"
                    variant="secondary"
                  />
                }
              />
            ) : found ? (
              <>
                {found.folders.length > 0 && (
                  <List>
                    {found.folders.map(({ id, name }) => (
                      <ListItem
                        key={id}
                        label={name}
                        startContent={<FolderClosed className="h-4 w-4" />}
                        endContent={<ChevronRight className="h-4 w-4" />}
                        onClick={() =>
                          setPath([...path, { ...top, drive: id, name }])
                        }
                      />
                    ))}
                  </List>
                )}
                <Text type="supporting">
                  {t("drive.files", { count: found.count })}
                </Text>
              </>
            ) : (
              <StudioLoading />
            )}
          </div>
        </LayoutContent>
      }
      footer={
        <LayoutFooter>
          <Button
            variant="primary"
            label={t("drive.chooseThis")}
            isDisabled={!found || found.count === 0}
            isLoading={isPicking}
            onClick={async () => {
              setIsPicking(true);
              await onPick(folder);
              onClose();
            }}
          />
        </LayoutFooter>
      }
    />
  );
}
