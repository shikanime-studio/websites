import type { ProjectFolder } from "@shikanime-studio/vfs/drive";
import type { MessageKey } from "../../i18n/messages";
import type { DriveFolder } from "../../lib/projects/place";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Link } from "@astryxdesign/core/Link";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Root } from "@shikanime-studio/vfs/drive";
import { Cause, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ChevronRight, Users } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { sharedDrive } from "../../lib/drive/drives";
import { sharedFoldersAtom, sharedPage } from "../../lib/drive/shared-atoms";
import { Folders } from "./DriveBrowser";

interface SharedBrowserProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onPick: (folder: DriveFolder) => Promise<void>;
}

/** Looks for photos in the projects that someone shares with others. */
export function SharedBrowser({ isOpen, onClose, onPick }: SharedBrowserProps) {
  const t = useWords();
  return (
    <Dialog
      aria-label={t("add.shared")}
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
    >
      {isOpen && <Shared onClose={onClose} onPick={onPick} />}
    </Dialog>
  );
}

function Shared({ onClose, onPick }: Omit<SharedBrowserProps, "isOpen">) {
  const t = useWords();
  const [opened, setOpened] = useState<ProjectFolder | null>(null);
  const title = t("add.shared");
  if (opened) {
    const { id: shared, name } = opened;
    return (
      <Folders
        above={{ name: t("shared"), open: () => setOpened(null) }}
        drive={sharedDrive(shared)}
        onClose={onClose}
        onPick={onPick}
        title={title}
        top={{ drive: Root, shared, name }}
      />
    );
  }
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
          <SharedList onOpen={setOpened} />
        </LayoutContent>
      }
    />
  );
}

function SharedList({ onOpen }: { onOpen: (folder: ProjectFolder) => void }) {
  const t = useWords();
  const result = useAtomValue(sharedFoldersAtom);
  const again = useAtomRefresh(sharedFoldersAtom);
  const about = ({ isMine, canAdd, owner }: ProjectFolder) => {
    if (isMine) return t("shared.mine");
    return t(canAdd ? "shared.of" : "shared.ofLooking", { owner });
  };
  if (AsyncResult.isFailure(result) && !result.waiting) {
    return <SharedProblem cause={result.cause} onAgain={again} />;
  }
  if (!AsyncResult.isSuccess(result)) {
    return <StudioLoading />;
  }
  if (result.value.length === 0) return <Text>{t("shared.none")}</Text>;
  return (
    <List>
      {result.value.map((folder) => (
        <ListItem
          key={folder.id}
          label={folder.name}
          description={about(folder)}
          startContent={<Users className="h-4 w-4" />}
          endContent={<ChevronRight className="h-4 w-4" />}
          onClick={() => onOpen(folder)}
        />
      ))}
    </List>
  );
}

/** What went wrong, what to tell someone, and whether Transfert can help. */
const Problems = [
  ["NotConnected", "shared.notAllowed", true],
  ["Denied", "shared.signedOut", true],
  ["NotShared", "shared.notIn", true],
  ["NothingPicked", "shared.empty", true],
  ["Unavailable", "shared.silent", false],
] as const satisfies ReadonlyArray<readonly [string, MessageKey, boolean]>;

/** Why shared projects do not show, and the way out. */
export function SharedProblem({
  cause,
  onAgain,
}: {
  readonly cause: Cause.Cause<unknown>;
  readonly onAgain: () => void;
}) {
  const t = useWords();
  const error = Cause.squash(cause);
  const [, words, isThere] =
    Problems.find(([tag]) => Predicate.isTagged(error, tag)) ??
    (["", "shared.failed", false] as const);
  return (
    <Banner
      status="warning"
      title={t(words)}
      description={
        isThere && (
          <Link href={sharedPage(window.location.href)} isExternalLink>
            {t("shared.goTo")}
          </Link>
        )
      }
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
