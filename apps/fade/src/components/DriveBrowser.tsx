import type { DriveFolder } from "../lib/place";
import { Banner } from "@astryxdesign/core/Banner";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { Root } from "@shikanime-studio/vfs/drive";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ChevronRight, FolderClosed } from "lucide-react";
import { useState } from "react";
import { connectedDriveAtom, driveFolderListAtom } from "../lib/drive-atoms";
import { Drives } from "../lib/drives";
import { ConnectGoogle } from "./ConnectGoogle";

interface DriveBrowserProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onPick: (folder: DriveFolder) => Promise<void>;
}

/** Looks for a folder of the drive. */
export function DriveBrowser({ isOpen, onClose, onPick }: DriveBrowserProps) {
  return (
    <Dialog
      aria-label="Choose from drive"
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
    >
      {isOpen && <Folders onClose={onClose} onPick={onPick} />}
    </Dialog>
  );
}

const filesText = (count: number) =>
  count === 0 ? "No files" : `${count} ${count === 1 ? "file" : "files"}`;

/** As it is on each visit to Google Drive, so it is no error. */
const isDenied = (cause: Cause.Cause<{ readonly _tag: string }>) =>
  (Cause.squash(cause) as { readonly _tag?: string })._tag === "Denied";

function Folders({ onClose, onPick }: Omit<DriveBrowserProps, "isOpen">) {
  const kind = useAtomValue(connectedDriveAtom) ?? "studio";
  const [path, setPath] = useState<readonly DriveFolder[]>([
    { drive: Root, kind, name: Drives[kind].name },
  ]);
  const folder = path.at(-1)!;
  const listing = useAtomValue(driveFolderListAtom(folder.drive));
  const again = useAtomRefresh(driveFolderListAtom(folder.drive));
  const [isPicking, setIsPicking] = useState(false);
  const found = AsyncResult.getOrElse(listing, () => null);
  const isLocked =
    kind === "google" &&
    AsyncResult.isFailure(listing) &&
    isDenied(listing.cause);

  return (
    <Layout
      header={
        <DialogHeader
          title="Choose from drive"
          onOpenChange={(open) => (open ? null : onClose())}
        />
      }
      content={
        <LayoutContent>
          <div className="flex flex-col gap-4">
            <Breadcrumbs>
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
                <Text>{Drives[kind].signedOut}</Text>
                <ConnectGoogle label="Connect to Google Drive" />
              </>
            ) : AsyncResult.isFailure(listing) && !listing.waiting ? (
              <Banner
                status="error"
                title={`The drive did not answer. You may be signed out of ${Drives[kind].name}.`}
                endContent={
                  <Button
                    label="Try again"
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
                          setPath([...path, { drive: id, kind, name }])
                        }
                      />
                    ))}
                  </List>
                )}
                <Text type="supporting">{filesText(found.count)}</Text>
              </>
            ) : (
              <Spinner size="md" shade="subtle" />
            )}
          </div>
        </LayoutContent>
      }
      footer={
        <LayoutFooter>
          <Button
            variant="primary"
            label="Choose this folder"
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
