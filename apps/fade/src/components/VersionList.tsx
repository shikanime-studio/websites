import type { AssistantRun } from "../lib/assistant-runs";
import type { Version } from "../lib/edits";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import * as stylex from "@stylexjs/stylex";
import { GitFork, Undo2 } from "lucide-react";
import { latestRun } from "../lib/assistant-runs";
import { currentFork, history, shownVersion } from "../lib/edits";
import { activeEditsAtom, editActionAtom } from "../lib/edits-atoms";

const styles = stylex.create({
  time: { paddingInline: spacingVars["--spacing-3"] },
  version: { justifyContent: "flex-start", minWidth: 0 },
});

const time = new Intl.DateTimeFormat(undefined, {
  dateStyle: "short",
  timeStyle: "short",
});

const labelOf = ({ author, label }: Version) =>
  author ? `${author.name}: ${label}` : label;

/** What the user did since goes too, so it has to say so. */
const undoLabel = ({ author, later }: AssistantRun) =>
  later === 0
    ? `Undo ${author.name}'s edits`
    : `Undo ${author.name}'s edits and ${later} after them`;

/** Every saved version of the current fork, newest first, and which one shows. */
export function VersionList() {
  const active = useAtomValue(activeEditsAtom);
  const dispatch = useAtomSet(editActionAtom);
  if (!active) return null;
  const { edits } = active;
  const run = latestRun(edits);
  const shown = shownVersion(edits);

  return (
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
              dispatch({ _tag: "showVersion", version: run.before.id })
            }
          />
        )}
        <ol
          aria-label="Versions"
          className="m-0 flex list-none flex-col gap-1 p-0"
        >
          {history(edits).map((version) => (
            <li
              key={version.id}
              aria-current={version.id === shown.id}
              className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <Button
                  width="100%"
                  xstyle={styles.version}
                  label={labelOf(version)}
                  size="sm"
                  variant={version.id === shown.id ? "secondary" : "ghost"}
                  onClick={() =>
                    dispatch({ _tag: "showVersion", version: version.id })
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
        {edits.shown !== undefined && (
          <Text type="supporting">
            Your next edit starts a fork here. The newer versions stay.
          </Text>
        )}
      </div>
  );
}
