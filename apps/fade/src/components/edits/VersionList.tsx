import type { Version } from "../../lib/edits/edits";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import * as stylex from "@stylexjs/stylex";
import { GitFork, Undo2 } from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { latestRun } from "../../lib/assistant/assistant-runs";
import { currentFork, history, shownVersion } from "../../lib/edits/edits";
import { activeEditsAtom, editActionAtom } from "../../lib/edits/edits-atoms";

const styles = stylex.create({
  time: { paddingInline: spacingVars["--spacing-3"] },
  version: { justifyContent: "flex-start", minWidth: 0 },
});

/** Every saved version of the current fork, newest first, and which one shows. */
export function VersionList() {
  const t = useWords();
  const words = useEditWords();
  const time = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    dateStyle: "short",
    timeStyle: "short",
  });
  const active = useAtomValue(activeEditsAtom);
  const dispatch = useAtomSet(editActionAtom);
  if (!active) return null;
  const { edits } = active;
  const labelOf = (version: Version) => {
    const label = words.version(edits, version);
    return version.author
      ? t("version.by", { name: version.author.name, version: label })
      : label;
  };
  const run = latestRun(edits);
  const shown = shownVersion(edits);

  return (
      <div className="flex flex-col gap-4">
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
        <ol
          aria-label={t("panel.versions")}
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
                label={t("version.forkFrom", { version: labelOf(version) })}
                size="sm"
                variant="ghost"
                onClick={() => dispatch({ _tag: "fork", version: version.id })}
              />
            </li>
          ))}
        </ol>
        {edits.shown !== undefined && (
          <Text type="supporting">
            {t("version.old")}
          </Text>
        )}
      </div>
  );
}
