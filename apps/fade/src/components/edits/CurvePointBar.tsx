import type { CurveId } from "../../lib/edits/curve-picks";
import type {
  AddedPoint,
  Changes,
  PlotCurve,
  PlotPoint,
} from "../../lib/edits/plot-points";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Pipette } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { chosenPointAtom } from "../../lib/edits/edits-atoms";
import { widestGap } from "../../lib/edits/plot-points";
import { photoToolAtom, takenToolAtom } from "../../lib/photos/tool-atom";
import { pullTargetAtom } from "../../lib/pull/pull-atoms";
import { sameTarget } from "../../lib/pull/targets";
import { AddKey, RemoveKey, RestoreKey } from "./PointKeys";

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
  onRestore: (changes: Changes) => void;
  /** A strip has no colors to pick from the photo. */
  kind: "curve" | "strip";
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

/** What can be done while no point is chosen. */
function hintOf(
  kind: CurvePointBarProps["kind"],
  isPicking: boolean,
  added: AddedPoint | null,
) {
  if (isPicking) return "curve.picking";
  if (kind === "curve") return "curve.hint";
  return added ? "strip.hint" : "strip.pull";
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
  onRestore,
  kind,
}: CurvePointBarProps) {
  const t = useWords();
  const [isPicking, pick] = usePicking(id);
  const added = curve.add(widestGap(curve.points));
  const hint = hintOf(kind, isPicking, added);
  return (
    <div
      role="group"
      aria-label={t("curve.points", { curve: name })}
      className="flex items-center gap-1"
    >
      {/* Two lines are as high as the buttons, so nothing moves. */}
      <div className="flex min-h-8 min-w-0 flex-1 items-center *:leading-4!">
        <Text type="supporting" hasTabularNumbers>
          {said ?? t(hint)}
        </Text>
      </div>
      {kind === "curve" && (
        <ToggleButton
          icon={<Pipette className="h-4 w-4" />}
          label={t("curve.pick")}
          tooltip={t("curve.pick")}
          isIconOnly
          size="sm"
          isPressed={isPicking}
          onPressedChange={pick}
        />
      )}
      <AddKey added={added} onAdd={onAdd} />
      <RemoveKey chosen={chosen} onRemove={onRemove} />
      <RestoreKey curve={curve} onRestore={onRestore} />
    </div>
  );
}
