import type { ReactNode } from "react";
import type { GradingPoint } from "../../lib/edits/grading-points";
import { useAtomSet } from "@effect/atom-react";
import { StudioContextMenu } from "@shikanime-studio/design";
import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import { usePointName } from "../../hooks/edits/usePointName";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { asAtFirst, without } from "../../lib/edits/grading-points";
import { menuOf } from "../../lib/menu";

interface PointMenuProps {
  module: string;
  point: GradingPoint;
  name: string;
  children: ReactNode;
}

/** What a right click on a point or a wheel offers. */
export function PointMenu({ module, point, name, children }: PointMenuProps) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const { setIsEditing } = usePointName(module, point.param);
  const set = (changes: Readonly<Record<string, number>>) => {
    for (const [param, value] of Object.entries(changes)) {
      dispatch({ _tag: "adjust", module, param, value });
    }
  };
  const isPlaced = point.usual < 0;
  return (
    <StudioContextMenu
      label={t("point.change", { name })}
      items={menuOf([
        {
          ...{ label: t("point.rename"), icon: Pencil },
          run: () => setIsEditing(true),
        },
        ...(isPlaced
          ? []
          : [
              {
                ...{ label: t("point.putBack"), icon: RotateCcw },
                run: () => set(asAtFirst(point)),
              },
            ]),
        ...(point.place === undefined
          ? []
          : [
              {
                ...{ label: t("curve.remove"), icon: Trash2 },
                run: () => set(without(point)),
              },
            ]),
      ])}
    >
      {children}
    </StudioContextMenu>
  );
}
