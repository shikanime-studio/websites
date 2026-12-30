import type { Version } from "../../lib/edits/edits";
import type { SavedEdits } from "../../lib/edits/versions-atoms";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Pin, Undo2 } from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { currentFork, history, shownVersion } from "../../lib/edits/edits";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { exportOf } from "../../lib/edits/exports";
import { isPinned, noteOn, pinnedVersions } from "../../lib/edits/marks";
import { shownVersionsAtom } from "../../lib/edits/versions-atoms";
import { StepsFromFile } from "./StepsFromFile";
import { VersionRow } from "./VersionRow";

/** Every saved version of the current fork, after what is pinned in any. */
export function VersionList() {
  const t = useWords();
  const words = useEditWords();
  const versions = useAtomValue(shownVersionsAtom);
  const dispatch = useAtomSet(editActionAtom);
  if (!versions) return null;
  const { edits, run } = versions;
  const pinned = pinnedVersions(edits);

  return (
    <div className="flex flex-col gap-3">
      {edits.forks.length > 1 && (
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
      )}
      {run && (
        <Button
          icon={<Undo2 className="h-4 w-4" />}
          label={t(run.later === 0 ? "version.undo" : "version.undoLater", {
            name: run.author.name,
            count: run.later,
          })}
          size="sm"
          variant="secondary"
          onClick={() =>
            dispatch({ _tag: "showVersion", version: run.before.id })
          }
        />
      )}
      {pinned.length > 0 && (
        <div className="border-s-accent-bg bg-muted border-s-4 p-1">
          <div className="flex items-center gap-1.5 px-1.5 pb-1">
            <Pin aria-hidden className="h-4 w-4 shrink-0 fill-current" />
            <Text type="label" weight="semibold">
              {t("version.pinned")}
            </Text>
          </div>
          <Rows name={t("version.pinned")} versions={pinned} edits={edits} />
        </div>
      )}
      <div>
        {pinned.length > 0 && (
          <div className="px-1.5 pb-1">
            <Text type="label" weight="semibold">
              {t("version.history")}
            </Text>
          </div>
        )}
        <Rows
          name={t("panel.versions")}
          versions={history(edits)}
          edits={edits}
        />
      </div>
      <StepsFromFile />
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
  const labelOf = (version: Version) => {
    const label = words.version(edits, version);
    return version.author
      ? t("version.by", { name: version.author.name, version: label })
      : label;
  };
  return (
    <ol
      aria-label={name}
      className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-x-0.5 gap-y-2 p-0"
    >
      {versions.map((version) => (
        <VersionRow
          key={version.id}
          version={version}
          label={labelOf(version)}
          note={noteOn(edits, version.id)}
          exported={exportOf(edits, version)}
          isPinned={isPinned(edits, version.id)}
          isShown={version.id === shown.id}
        />
      ))}
    </ol>
  );
}
