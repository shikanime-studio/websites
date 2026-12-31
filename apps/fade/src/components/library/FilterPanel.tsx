import type { PanelProps } from "../../lib/workspace/panel-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { Undo2 } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { layoutAtom } from "../../lib/workspace/layout-atoms";
import { FilterForm } from "./FilterForm";

/** The filter in a panel of its own, beside the photos that it leaves. */
export function FilterPanel({ id, place }: PanelProps) {
  const t = useWords();
  const change = useAtomSet(layoutAtom);
  return (
    <div className="flex flex-col gap-3 p-3">
      <FilterForm />
      <Button
        icon={<Undo2 aria-hidden className="h-4 w-4" />}
        label={t("groups.putBack", { group: t("panel.photos") })}
        onClick={() => change({ _tag: "putBack", place, id })}
        size="sm"
        variant="ghost"
        width="100%"
      />
    </div>
  );
}
