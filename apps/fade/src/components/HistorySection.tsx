import type { AssistantRun } from "../lib/assistant-runs";
import type { Version } from "../lib/edits";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import * as stylex from "@stylexjs/stylex";
import { GitFork, History, Undo2 } from "lucide-react";
import { latestRun } from "../lib/assistant-runs";
import { currentFork, history } from "../lib/edits";
import { activeEditsAtom, editActionAtom } from "../lib/edits-atoms";
import { CollapsibleSection } from "./CollapsibleSection";

const styles = stylex.create({
  time: { paddingInline: spacingVars["--spacing-3"] },
  version: { justifyContent: "flex-start", minWidth: 0 },
});

const time = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const labelOf = ({ author, label }: Version) =>
  author ? `${author.name}: ${label}` : label;

/** What the user did since goes too, so it has to say so. */
const undoLabel = ({ author, later }: AssistantRun) =>
  later === 0
    ? `Undo ${author.name}'s edits`
    : `Undo ${author.name}'s edits and ${later} after them`;

/** Every saved version of the current fork, newest first. */
export function HistorySection() {
  const active = useAtomValue(activeEditsAtom);
  const dispatch = useAtomSet(editActionAtom);
  if (!active) return null;
  const { edits } = active;
  const run = latestRun(edits);

  return (
    <CollapsibleSection
      title="History"
      id="sidebarSectionCollapsedHistory"
      icon={History}
    >
      <div className="flex flex-col gap-4">
        {edits.forks.length > 1 && (
          <Selector
            label="Fork"
            size="sm"
            options={edits.forks.map(({ id, name }) => ({
              value: id,
              label: name,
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
            label={undoLabel(run)}
            size="sm"
            variant="secondary"
            onClick={() =>
              dispatch({ _tag: "restore", version: run.before.id })
            }
          />
        )}
        <ol
          aria-label="Versions"
          className="m-0 flex max-h-80 list-none flex-col gap-1 overflow-y-auto p-0"
        >
          {history(edits).map((version, index) => (
            <li key={version.id} className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <Button
                  width="100%"
                  xstyle={styles.version}
                  label={labelOf(version)}
                  size="sm"
                  tooltip={
                    index === 0 ? "Current version" : "Return to this version"
                  }
                  variant={index === 0 ? "secondary" : "ghost"}
                  onClick={() =>
                    dispatch({ _tag: "restore", version: version.id })
                  }
                />
                <Text type="label" color="secondary" xstyle={styles.time}>
                  {time.format(version.createdAt)}
                </Text>
              </div>
              <IconButton
                icon={<GitFork className="h-4 w-4" />}
                label={`Fork from ${labelOf(version)}`}
                size="sm"
                variant="ghost"
                onClick={() => dispatch({ _tag: "fork", version: version.id })}
              />
            </li>
          ))}
        </ol>
      </div>
    </CollapsibleSection>
  );
}
