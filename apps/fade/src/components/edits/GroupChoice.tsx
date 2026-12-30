import type { RenderPlugin } from "@shikanime-studio/images";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";

/** Which of the groups of a tool is on show, where it has more than one. */
export function GroupChoice({
  plugin,
  groups,
  value,
  onChange,
}: {
  plugin: RenderPlugin;
  groups: readonly string[];
  value: string;
  onChange: (group: string) => void;
}) {
  const t = useWords();
  const modules = useModuleWords();
  if (groups.length < 2) return null;
  return (
    <SegmentedControl
      label={t("step.groups", { module: modules.label(plugin) })}
      size="sm"
      value={value}
      onChange={onChange}
      // Five words are too wide for the narrowest phone.
      className="h-auto! flex-wrap pointer-coarse:[&>button]:min-h-10"
    >
      {groups.map((name) => (
        <SegmentedControlItem
          key={name}
          value={name}
          label={modules.group(name)}
        />
      ))}
    </SegmentedControl>
  );
}
