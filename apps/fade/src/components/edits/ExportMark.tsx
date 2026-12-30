import type { VersionExport } from "../../lib/edits/exports";
import { Text } from "@astryxdesign/core/Text";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { WorkspaceIcons } from "../../lib/icons";

/** When a version was exported, and whether the photo has changed since. */
export function ExportMark({ at, state }: VersionExport) {
  const t = useWords();
  const when = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    dateStyle: "short",
    timeStyle: "short",
  }).format(at);
  return (
    <div className="flex items-center gap-1.5 px-3">
      <WorkspaceIcons.export
        aria-hidden
        className={`h-3.5 w-3.5 shrink-0 ${state === "changed" ? "opacity-50" : ""}`}
      />
      <Text type="label" color={state === "changed" ? "secondary" : "primary"}>
        {t(`version.exported.${state}`, { when })}
      </Text>
    </div>
  );
}
