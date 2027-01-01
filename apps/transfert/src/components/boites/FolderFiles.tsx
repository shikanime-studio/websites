import type { Common } from "@shikanime-studio/foundation/failure";
import type { Unread } from "@shikanime-studio/foundation/loading/loaded";
import type { Entry, FileEntry } from "@shikanime-studio/vfs";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Text } from "@astryxdesign/core/Text";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { StudioLongList } from "@shikanime-studio/design/list";
import { Allow } from "@shikanime-studio/foundation/access/allow";
import { boitesPermission } from "@shikanime-studio/foundation/boites/permission";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { FileSize } from "@shikanime-studio/std";
import { Cause } from "effect";
import { ChevronRight, FolderClosed } from "lucide-react";
import { useWords } from "../../i18n/messages";
import {
  folderAtom,
  isUnallowed,
  pickFailureWords,
} from "../../lib/boites/picking";

type PickError = Parameters<typeof pickFailureWords>[0];
type PickFailure = PickError | Common;

interface FolderFilesProps {
  readonly way: string;
  readonly chosen: ReadonlyMap<string, FileEntry>;
  readonly onOpen: (folder: string) => void;
  readonly onChoose: (file: FileEntry, isChosen: boolean) => void;
}

/** Why the folder does not show, and what helps. */
function NotOpened({ cause, again, isTrying }: Unread<PickFailure>) {
  const t = useWords();
  const own = (error: PickError) => t(pickFailureWords(error));
  const needsLeave = cause.reasons.some(
    (reason) => Cause.isFailReason(reason) && isUnallowed(reason.error),
  );
  return needsLeave ? (
    <div className="flex flex-col items-start gap-3">
      <FailureText cause={cause} own={own} />
      <Allow permission={boitesPermission} onAllowed={again} />
    </div>
  ) : (
    <NotLoaded {...{ again, cause, isTrying, own }} />
  );
}

/** What is in the open folder, or why it does not show and what helps. */
export function FolderFiles(props: FolderFilesProps) {
  return (
    <Loaded
      atom={folderAtom(props.way)}
      failed={(unread) => <NotOpened {...unread} />}
    >
      {({ entries }) => <Entries {...props} entries={entries} />}
    </Loaded>
  );
}

function Entries({
  entries,
  ...props
}: FolderFilesProps & { readonly entries: readonly Entry[] }) {
  const t = useWords();
  if (entries.length === 0) {
    return <Text color="secondary">{t("pick.empty")}</Text>;
  }
  return (
    <StudioLongList
      aria-label={t("pick.title")}
      className="m-0 flex list-none flex-col p-0"
      items={entries}
      keyOf={({ id }) => id}
    >
      {(entry, place) => (
        <li {...place} className="border-border border-b">
          {entry.kind === "folder" ? (
            <SubfolderRow
              name={entry.name}
              onOpen={() => props.onOpen(entry.id)}
            />
          ) : (
            <FileRow {...props} file={entry} />
          )}
        </li>
      )}
    </StudioLongList>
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
