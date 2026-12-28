import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Schema } from "effect";
import { useWords } from "../../i18n/messages";
import {
  exportChoicesAtom,
  exportScopeAtom,
} from "../../lib/export/export-atoms";

const isScope = Schema.is(Schema.Literals(["one", "chosen", "all"]));

/** Whether it is the photo on screen, or several. Nothing to choose for one. */
export function ScopeChoice() {
  const t = useWords();
  const choices = useAtomValue(exportChoicesAtom);
  const [scope, setScope] = useAtom(exportScopeAtom);
  if (choices.size < 2) return null;
  return (
    <SegmentedControl
      label={t("export.which")}
      value={scope}
      onChange={(value) => isScope(value) && setScope(value)}
    >
      {Array.from(choices, ([value, items]) => (
        <SegmentedControlItem
          key={value}
          value={value}
          label={t(`export.which.${value}`, { count: items.length })}
        />
      ))}
    </SegmentedControl>
  );
}
