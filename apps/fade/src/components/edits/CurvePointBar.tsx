import type { CurveId } from "../../lib/edits/curve-picks";
import type {
  AddedPoint,
  PlotCurve,
  PlotPoint,
} from "../../lib/edits/plot-points";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Pipette, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { sameCurve } from "../../lib/edits/curve-picks";
import { chosenPointAtom, pickModeAtom } from "../../lib/edits/edits-atoms";
import { widestGap } from "../../lib/edits/plot-points";

interface CurvePointBarProps {
  id: CurveId;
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
  id,
  name,
  curve,
  chosen,
  said,
  onAdd,
  onRemove,
}: CurvePointBarProps) {
  const t = useWords();
  const hold = useAtomSet(chosenPointAtom);
  const [mode, choose] = useAtom(pickModeAtom);
  const isPicking =
    typeof mode === "object" && mode !== null && sameCurve(mode, id);
  const pick = (isOn: boolean) => {
    // What to do next takes the place of where the chosen point is.
    hold(null);
    choose(isOn ? id : null);
  };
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
          {said ?? t(isPicking ? "curve.picking" : "curve.hint")}
        </Text>
      </div>
      <ToggleButton
        icon={<Pipette className="h-4 w-4" />}
        label={t("curve.pick")}
        tooltip={t("curve.pick")}
        isIconOnly
        size="sm"
        isPressed={isPicking}
        onPressedChange={pick}
      />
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
