import type { PointsControl } from "@shikanime-studio/images";
import type { AddedPoint, TonePoint } from "../../lib/edits/tone-points";
import { Text } from "@astryxdesign/core/Text";
import { StudioIconButton } from "@shikanime-studio/design";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { addPoint, tonePoints, widestGap } from "../../lib/edits/tone-points";

interface CurvePointBarProps {
  control: PointsControl;
  values: Readonly<Record<string, number>>;
  chosen: TonePoint | undefined;
  onAdd: (added: AddedPoint) => void;
  onRemove: (slot: number) => void;
}

/** Where the chosen point is, and buttons for who can't press twice on it. */
export function CurvePointBar({
  control,
  values,
  chosen,
  onAdd,
  onRemove,
}: CurvePointBarProps) {
  const t = useWords();
  const amount = useAmount();
  const added = addPoint(
    control,
    values,
    widestGap(tonePoints(control, values)),
  );
  const isEnd = chosen?.kind === "end";
  const addLabel = t(added ? "curve.add" : "curve.full");
  const removeLabel = t(isEnd ? "curve.reset" : "curve.remove");
  return (
    <div className="flex items-center gap-1">
      <div className="min-w-0 flex-1">
        <Text type="supporting" hasTabularNumbers>
          {chosen
            ? t("curve.at", { from: amount(chosen.x), to: amount(chosen.y) })
            : t("curve.hint")}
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
          isEnd ? (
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
