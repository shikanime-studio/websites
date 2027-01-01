import type { VersionExport } from "../../lib/edits/exports";
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";
import { useMoment } from "../../i18n/moments";
import { WorkspaceIcons } from "../../lib/icons";

/** When a version was exported, and whether the photo has changed since. */
export function ExportMark({ at, state }: VersionExport) {
  const t = useWords();
  const when = useMoment()(at);
  return (
    <div className="flex items-start gap-1.5 ps-17 pe-2">
      <WorkspaceIcons.export
        aria-hidden
        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${state === "changed" ? "opacity-50" : ""}`}
      />
      <Text
        type="supporting"
        color={state === "changed" ? "secondary" : "primary"}
      >
        {t(`version.exported.${state}`, { when })}
      </Text>
    </div>
  );
}
