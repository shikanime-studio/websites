import type { driveFolderListAtom } from "../../lib/drive/drive-atoms";
import type { Drive } from "../../lib/drive/drives";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioTogether } from "@shikanime-studio/design";
import { Cause, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ChevronRight, FolderClosed } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { ConnectAgain } from "./ConnectAgain";

/** As it is on each visit to some drives, so it is no error. */
const isDenied = (cause: Cause.Cause<unknown>) =>
  Predicate.isTagged(Cause.squash(cause), "Denied");

interface Folder {
  readonly id: string;
  readonly name: string;
}

/** The folders in the open one, and how many photos it has. */
export function FolderListing({
  drive,
  list,
  onOpen,
}: {
  readonly drive: Drive;
  readonly list: ReturnType<typeof driveFolderListAtom>;
  readonly onOpen: (folder: Folder) => void;
}) {
  const t = useWords();
  const listing = useAtomValue(list);
  const again = useAtomRefresh(list);
  if (AsyncResult.isFailure(listing)) {
    if (drive.isRenewed && isDenied(listing.cause)) {
      return <SignedOut drive={drive} />;
    }
    if (!listing.waiting) return <NotListed drive={drive} onAgain={again} />;
  }
  const found = AsyncResult.getOrElse(listing, () => null);
  return (
    <StudioTogether isRead={found !== null}>
      {found && (
        <>
          {found.folders.length > 0 && (
            <List>
              {found.folders.map((folder) => (
                <ListItem
                  key={folder.id}
                  label={folder.name}
                  startContent={<FolderClosed className="h-4 w-4" />}
                  endContent={<ChevronRight className="h-4 w-4" />}
                  onClick={() => onOpen(folder)}
                />
              ))}
            </List>
          )}
          <Text type="supporting">
            {t("drive.files", { count: found.count })}
          </Text>
        </>
      )}
    </StudioTogether>
  );
}

function SignedOut({ drive }: { readonly drive: Drive }) {
  const t = useWords();
  return (
    <>
      <Text>{t(drive.says.signedOut)}</Text>
      <ConnectAgain
        drive={drive}
        label={t("drive.connectNamed", { drive: drive.name })}
      />
    </>
  );
}

function NotListed({
  drive,
  onAgain,
}: {
  readonly drive: Drive;
  readonly onAgain: () => void;
}) {
  const t = useWords();
  return (
    <Banner
      status="error"
      title={t("drive.notListed", { drive: drive.name })}
      endContent={
        <Button
          label={t("fade.tryAgain")}
          onClick={onAgain}
          size="sm"
          variant="secondary"
        />
      }
    />
  );
}
