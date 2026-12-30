import type {
  AddedPoint,
  PlotCurve,
  PlotPoint,
} from "../../lib/edits/plot-points";
import { Text } from "@astryxdesign/core/Text";
import { StudioIconButton } from "@shikanime-studio/design";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { widestGap } from "../../lib/edits/plot-points";

interface CurvePointBarProps {
  /** What the curve is called. */
  name: string;
  curve: PlotCurve;
  chosen: PlotPoint | undefined;
  /** Where that is, in words. */
  said: string | undefined;
  onAdd: (added: AddedPoint) => void;
  onRemove: (slot: number) => void;
}

/** Where the chosen point is, and buttons for who can't press twice on it. */
export function CurvePointBar({
  name,
  curve,
  chosen,
  said,
  onAdd,
  onRemove,
}: CurvePointBarProps) {
  const t = useWords();
  const added = curve.add(widestGap(curve.points));
  const stays = chosen !== undefined && chosen.kind !== "placed";
  const addLabel = t(added ? "curve.add" : "curve.full");
  const removeLabel = t(
    chosen?.kind === "end"
      ? "curve.reset"
      : stays
        ? "curve.level"
        : "curve.remove",
  );
  return (
    <div
      role="group"
      aria-label={t("curve.points", { curve: name })}
      className="flex items-center gap-1"
    >
      <div className="min-w-0 flex-1">
        <Text type="supporting" hasTabularNumbers>
          {said ?? t("curve.hint")}
        </Text>
      </div>
      <StudioIconButton
        icon={<Plus className="h-4 w-4" />}
        label={addLabel}
        size="sm"
        variant="ghost"
        isDisabled={!added}
        onClick={() => added && onAdd(added)}
      />
      <StudioIconButton
        icon={
          stays ? (
            <RotateCcw className="h-4 w-4" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )
        }
        label={removeLabel}
        size="sm"
        variant="ghost"
        isDisabled={!chosen}
        onClick={() => chosen && onRemove(chosen.slot)}
      />
    </div>
  );
}
