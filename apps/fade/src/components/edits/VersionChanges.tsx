import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";

interface VersionChangesProps {
  /** Of the version. */
  readonly label: string;
  readonly changes: readonly string[];
}

/** All that changed in a version, where its name does not say it. */
export function VersionChanges({ label, changes }: VersionChangesProps) {
  const t = useWords();
  const [extent, setExtent] = useState<"all" | "some">("some");
  if (changes.length === 0) return null;
  const { mostChanges } = PAGE_POLICY.versions;
  const more = changes.length - mostChanges;
  const shown = extent === "all" ? changes : changes.slice(0, mostChanges);
  return (
    <div className="flex flex-col items-start py-1">
      <ul
        aria-label={t("version.changes", { version: label })}
        className="marker:text-secondary m-0 list-disc ps-7 pe-3 [overflow-wrap:anywhere]"
      >
        {shown.map((change) => (
          <li key={change} className="leading-4">
            <Text type="supporting">{change}</Text>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <Button
          aria-expanded={extent === "all"}
          label={
            extent === "all"
              ? t("version.changesFewer")
              : t("version.changesMore", { count: more })
          }
          size="sm"
          variant="ghost"
          onClick={() => setExtent(extent === "all" ? "some" : "all")}
        />
      )}
    </div>
  );
}
