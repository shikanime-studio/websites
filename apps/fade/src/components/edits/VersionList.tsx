import type { AssistantRun } from "../../lib/assistant/assistant-runs";
import type { Version } from "../../lib/edits/edits";
import type { SavedEdits } from "../../lib/edits/versions-atoms";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioLongList } from "@shikanime-studio/design/list";
import { Pin, Undo2 } from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { currentFork, history, shownVersion } from "../../lib/edits/edits";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { exportOf } from "../../lib/edits/exports";
import { isPinned, noteOn, pinnedVersions } from "../../lib/edits/marks";
import { shownVersionsAtom } from "../../lib/edits/versions-atoms";
import { VersionAttribute } from "../../lib/pointing/marks";
import { VersionRow } from "./VersionRow";

const Title = ({ text }: { text: string }) => (
  <Text type="label" weight="semibold">
    {text}
  </Text>
);

/** Every saved version of the current fork, after what is pinned in any. */
export function VersionList() {
  const t = useWords();
  const versions = useAtomValue(shownVersionsAtom);
  if (!versions) return null;
  const { edits, run } = versions;
  const pinned = pinnedVersions(edits);
  return (
    <div className="flex flex-col gap-3">
      {edits.forks.length > 1 && <ForkSelector edits={edits} />}
      {run && <UndoRun run={run} />}
      {pinned.length > 0 && <Pinned versions={pinned} edits={edits} />}
      <div>
        {pinned.length > 0 && (
          <div className="px-1.5 pb-1">
            <Title text={t("version.history")} />
          </div>
        )}
        <Rows
          name={t("panel.versions")}
          versions={history(edits)}
          edits={edits}
        />
      </div>
    </div>
  );
}

function ForkSelector({ edits }: { edits: SavedEdits }) {
  const t = useWords();
  const words = useEditWords();
  const dispatch = useAtomSet(editActionAtom);
  return (
    <Selector
      label={t("version.fork")}
      size="sm"
      options={edits.forks.map(({ id, name }) => ({
        value: id,
        label: words.fork(name),
      }))}
      value={currentFork(edits).id}
      onChange={(fork) => {
        if (fork) dispatch({ _tag: "switchFork", fork });
      }}
    />
  );
}

/** Takes back what the assistant did in a row. */
function UndoRun({ run }: { run: AssistantRun }) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  return (
    <Button
      icon={<Undo2 className="h-4 w-4" />}
      label={t(run.later === 0 ? "version.undo" : "version.undoLater", {
        name: run.author.name,
        count: run.later,
      })}
      size="sm"
      variant="secondary"
      onClick={() => dispatch({ _tag: "showVersion", version: run.before.id })}
    />
  );
}

function Pinned({ versions, edits }: Omit<RowsProps, "name">) {
  const t = useWords();
  return (
    <div className="bg-muted p-1">
      <div className="flex items-center gap-1.5 px-1.5 pb-1">
        <Pin aria-hidden className="h-4 w-4 shrink-0 fill-current" />
        <Title text={t("version.pinned")} />
      </div>
      <Rows name={t("version.pinned")} versions={versions} edits={edits} />
    </div>
  );
}

interface RowsProps {
  readonly name: string;
  readonly versions: readonly Version[];
  readonly edits: SavedEdits;
}

/** Versions, newest first, and which one shows. */
function Rows({ name, versions, edits }: RowsProps) {
  const t = useWords();
  const words = useEditWords();
  const shown = shownVersion(edits);
  const namesOf = (version: Version) => {
    const name = words.version(edits, version);
    const label = version.author
      ? t("version.by", { name: version.author.name, version: name })
      : name;
    return { name, label };
  };
  return (
    <StudioLongList
      aria-label={name}
      as="ol"
      className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-0.5 p-0"
      items={versions}
      keyOf={({ id }) => id}
      mark={{ by: VersionAttribute, as: ({ id }) => id }}
    >
      {(version, place) => (
        <VersionRow
          place={place}
          version={version}
          {...namesOf(version)}
          changes={words.changes(edits, version)}
          note={noteOn(edits, version.id)}
          exported={exportOf(edits, version)}
          isPinned={isPinned(edits, version.id)}
          isShown={version.id === shown.id}
        />
      )}
    </StudioLongList>
  );
}
