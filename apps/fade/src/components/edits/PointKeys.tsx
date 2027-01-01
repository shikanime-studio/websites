import type {
  AddedPoint,
  Changes,
  PlotCurve,
  PlotPoint,
} from "../../lib/edits/plot-points";
import { StudioIconButton } from "@shikanime-studio/design";
import { CornerDownLeft, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Adds a point where the others are the furthest apart. */
export function AddKey({
  added,
  onAdd,
}: {
  added: AddedPoint | null;
  onAdd: (added: AddedPoint) => void;
}) {
  const t = useWords();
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

/** An end goes back to its corner, and stays. */
const removalOf = ({ kind }: PlotPoint) =>
  kind === "end"
    ? ({ icon: CornerDownLeft, says: "curve.reset" } as const)
    : ({ icon: Trash2, says: "curve.remove" } as const);

/** All points as they were at first. */
export function RestoreKey({
  curve: { restored },
  onRestore,
}: {
  curve: PlotCurve;
  onRestore: (changes: Changes) => void;
}) {
  const t = useWords();
  return (
    <StudioIconButton
      icon={<RotateCcw className="h-4 w-4" />}
      label={t("curve.restore")}
      size="sm"
      variant="ghost"
      isDisabled={!restored}
      onClick={() => restored && onRestore(restored)}
    />
  );
}

export function RemoveKey({
  chosen,
  onRemove,
}: {
  chosen: PlotPoint | undefined;
  onRemove: (slot: number) => void;
}) {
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
