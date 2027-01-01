import type { CurveId } from "../../lib/edits/curve-picks";
import type {
  AddedPoint,
  PlotCurve,
  PlotPoint,
} from "../../lib/edits/plot-points";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Pipette, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { chosenPointAtom } from "../../lib/edits/edits-atoms";
import { widestGap } from "../../lib/edits/plot-points";
import { photoToolAtom, takenToolAtom } from "../../lib/photos/tool-atom";
import { pullTargetAtom } from "../../lib/pull/pull-atoms";
import { sameTarget } from "../../lib/pull/targets";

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

/** Whether a drag on the photo changes this curve. */
function usePicking(id: CurveId) {
  const hold = useAtomSet(chosenPointAtom);
  const [target, aim] = useAtom(pullTargetAtom);
  const take = useAtomSet(takenToolAtom);
  const isPulling = useAtomValue(photoToolAtom) === "pull";
  const own = { kind: "curve", ...id } as const;
  const pick = (isOn: boolean) => {
    // What to do next takes the place of where the chosen point is.
    hold(null);
    if (isOn) aim(own);
    take(isOn ? "pull" : null);
  };
  return [isPulling && sameTarget(target, own), pick] as const;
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
  const [isPicking, pick] = usePicking(id);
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
      <AddKey curve={curve} onAdd={onAdd} />
      <RemoveKey chosen={chosen} onRemove={onRemove} />
    </div>
  );
}

/** Adds a point where the others are the furthest apart. */
function AddKey({ curve, onAdd }: Pick<CurvePointBarProps, "curve" | "onAdd">) {
  const t = useWords();
  const added = curve.add(widestGap(curve.points));
  return (
    <StudioIconButton
      icon={<Plus className="h-4 w-4" />}
      label={t(added ? "curve.add" : "curve.full")}
      size="sm"
      variant="ghost"
      isDisabled={!added}
      onClick={() => added && onAdd(added)}
    />
  );
}

/** What was not placed by hand goes back to where it was, and stays. */
const removalOf = ({ kind }: PlotPoint) => {
  if (kind === "placed") return { icon: Trash2, says: "curve.remove" } as const;
  const says = kind === "end" ? "curve.reset" : "curve.level";
  return { icon: RotateCcw, says } as const;
};

function RemoveKey({
  chosen,
  onRemove,
}: Pick<CurvePointBarProps, "chosen" | "onRemove">) {
  const t = useWords();
  const { icon: Icon, says } = chosen
    ? removalOf(chosen)
    : { icon: Trash2, says: "curve.remove" as const };
  return (
    <StudioIconButton
      icon={<Icon className="h-4 w-4" />}
      label={t(says)}
      size="sm"
      variant="ghost"
      isDisabled={!chosen}
      onClick={() => chosen && onRemove(chosen.slot)}
    />
  );
}
