import type { SaidChange } from "../../i18n/edit-words";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { typographyVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";

const styles = stylex.create({
  text: { minWidth: 0, overflowWrap: "anywhere" },
  value: {
    flexShrink: 0,
    fontFamily: typographyVars["--font-family-code"],
  },
});

interface VersionChangesProps {
  /** Of the version. */
  readonly label: string;
  readonly changes: readonly SaidChange[];
}

/** All that changed in a version, where its name does not say it. */
export function VersionChanges({ label, changes }: VersionChangesProps) {
  const t = useWords();
  const [extent, setExtent] = useState<"all" | "some">("some");
  if (changes.length === 0) return null;
  const { mostChanges } = PAGE_POLICY.versions;
  // A button for the last one would take the room of it.
  const isLong = changes.length > mostChanges + 1;
  const isCut = isLong && extent === "some";
  const shown = isCut ? changes.slice(0, mostChanges) : changes;
  return (
    <div className="flex flex-col items-start ps-17 pe-2 pb-1">
      <ul
        aria-label={t("version.changes", { version: label })}
        className="m-0 w-full list-none p-0"
      >
        {shown.map((change, index) => (
          <li key={`${change.step} ${change.text} ${change.value}`}>
            {change.step !== undefined &&
              change.step !== shown[index - 1]?.step && (
                <Text type="supporting" color="primary" display="block">
                  {change.step}
                </Text>
              )}
            <ChangeLine {...change} />
          </li>
        ))}
      </ul>
      {isLong && (
        <div className="-ms-3">
          <Button
            aria-expanded={!isCut}
            label={
              isCut
                ? t("version.changesMore", {
                    count: changes.length - mostChanges,
                  })
                : t("version.changesFewer")
            }
            size="sm"
            variant="ghost"
            onClick={() => setExtent(isCut ? "all" : "some")}
          />
        </div>
      )}
    </div>
  );
}

/** What was changed, and across from it what it was set to. */
function ChangeLine({ text, value }: SaidChange) {
  return (
    <div className="flex items-baseline justify-between gap-2 leading-5">
      <Text type="supporting" xstyle={styles.text}>
        {text}
      </Text>
      {value !== undefined && (
        <Text type="supporting" hasTabularNumbers xstyle={styles.value}>
          {value}
        </Text>
      )}
    </div>
  );
}
