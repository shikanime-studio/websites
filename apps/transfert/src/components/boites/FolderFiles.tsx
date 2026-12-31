import type { Common } from "@shikanime-studio/foundation/failure";
import type { FileEntry } from "@shikanime-studio/vfs";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { Allow } from "@shikanime-studio/foundation/access/allow";
import { boitesPermission } from "@shikanime-studio/foundation/boites/permission";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { FileSize } from "@shikanime-studio/std";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ChevronRight, FolderClosed } from "lucide-react";
import { useWords } from "../../i18n/messages";
import {
  folderAtom,
  isUnallowed,
  pickFailureWords,
} from "../../lib/boites/picking";

type PickFailure = Parameters<typeof pickFailureWords>[0] | Common;

interface FolderFilesProps {
  readonly way: string;
  readonly chosen: ReadonlyMap<string, FileEntry>;
  readonly onOpen: (folder: string) => void;
  readonly onChoose: (file: FileEntry, isChosen: boolean) => void;
}

/** Why the folder does not show, and what helps. */
function NotOpened({
  cause,
  again,
}: {
  readonly cause: Cause.Cause<PickFailure>;
  readonly again: () => void;
}) {
  const t = useWords();
  const needsLeave = cause.reasons.some(
    (reason) => Cause.isFailReason(reason) && isUnallowed(reason.error),
  );
  return (
    <div className="flex flex-col items-start gap-3">
      <FailureText cause={cause} own={(error) => t(pickFailureWords(error))} />
      {needsLeave ? (
        <Allow permission={boitesPermission} onAllowed={again} />
      ) : (
        <Button
          label={t("pick.again")}
          onClick={again}
          size="sm"
          variant="secondary"
        />
      )}
    </div>
  );
}

/** What is in the open folder, or why it does not show and what helps. */
export function FolderFiles(props: FolderFilesProps) {
  const t = useWords();
  const folder = folderAtom(props.way);
  const read = useAtomValue(folder);
  const again = useAtomRefresh(folder);
  if (AsyncResult.isFailure(read) && !read.waiting) {
    return <NotOpened again={again} cause={read.cause} />;
  }
  const found = AsyncResult.getOrElse(read, () => null);
  if (found === null) return <StudioLoading />;
  if (found.entries.length === 0) {
    return <Text color="secondary">{t("pick.empty")}</Text>;
  }
  return (
    <ul
      aria-label={t("pick.title")}
      className="m-0 flex list-none flex-col p-0"
    >
      {found.entries.map((entry) => (
        <li className="border-border border-b" key={entry.id}>
          {entry.kind === "folder" ? (
            <SubfolderRow
              name={entry.name}
              onOpen={() => props.onOpen(entry.id)}
            />
          ) : (
            <FileRow {...props} file={entry} />
          )}
        </li>
      ))}
    </ul>
  );
}

function SubfolderRow({
  name,
  onOpen,
}: {
  readonly name: string;
  readonly onOpen: () => void;
}) {
  return (
    <button
      className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left text-sm"
      onClick={onOpen}
      type="button"
    >
      <FolderClosed aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 grow truncate">{name}</span>
      <ChevronRight aria-hidden className="size-4 shrink-0" />
    </button>
  );
}

/** One file to choose, by a press on its name too. */
function FileRow({
  file,
  chosen,
  onChoose,
}: FolderFilesProps & { readonly file: FileEntry }) {
  const language = useLanguage();
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <CheckboxInput
        label={file.name}
        onChange={(isChosen) => onChoose(file, isChosen)}
        value={chosen.has(file.id)}
      />
      <span className="text-secondary shrink-0 font-mono text-xs">
        {FileSize.format(file.size, language)}
      </span>
    </div>
  );
}
