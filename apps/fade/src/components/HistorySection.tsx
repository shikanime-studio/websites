import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import * as stylex from "@stylexjs/stylex";
import { GitFork, History } from "lucide-react";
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

/** Every saved version of the current fork, newest first. */
export function HistorySection() {
  const active = useAtomValue(activeEditsAtom);
  const dispatch = useAtomSet(editActionAtom);
  if (!active) return null;
  const { edits } = active;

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
                  label={version.label}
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
                label={`Fork from ${version.label}`}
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
