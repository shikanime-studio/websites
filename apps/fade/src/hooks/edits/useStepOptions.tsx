import type { DropdownMenuOption } from "@astryxdesign/core/DropdownMenu";
import type { MenuAction } from "../../lib/menu";
import { useAtomValue } from "@effect/atom-react";
import {
  Check,
  Drama,
  PaintbrushVertical,
  Plus,
  ScanFace,
  SquareDashed,
  Wallpaper,
} from "lucide-react";
import { useWords } from "../../i18n/messages";
import { PlaceKinds } from "../../lib/edits/edits";
import { chosenStepAtom } from "../../lib/edits/step-atoms";
import { LayerIcons } from "../../lib/icons";
import { menuOf } from "../../lib/menu";
import { useAddedSteps } from "./useStepActions";
import { useStepArea } from "./useStepArea";
import { useStepChanges } from "./useStepChanges";

const iconClass = "h-4 w-4";

/** Astryx ends a menu after 300 pixels, a bit before the last of these lines. */
export const AddMenuStyle = { maxHeight: "clamp(12rem, 50dvh, 27rem)" };

/** The lines of a menu that adds a step or a split after another, or last. */
export function useAddOptions(after?: string): DropdownMenuOption[] {
  const t = useWords();
  const { split, ...added } = useAddedSteps(after);
  return [
    {
      ...{ type: "section", id: "places", title: t("graph.places") },
      items: menuOf(added.places),
    },
    { type: "divider" },
    ...menuOf([split, ...added.made]),
    {
      ...{ id: "retouch", label: t("graph.retouch") },
      icon: <ScanFace className={iconClass} />,
      items: menuOf(added.retouches),
    },
    {
      ...{ id: "makeup", label: t("graph.makeup") },
      icon: <PaintbrushVertical className={iconClass} />,
      items: menuOf(added.makeup),
    },
    {
      ...{ id: "backdrops", label: t("graph.backdrops") },
      icon: <Wallpaper className={iconClass} />,
      items: menuOf(added.backdrops),
    },
    {
      ...{ id: "cosplay", label: t("graph.cosplay") },
      icon: <Drama className={iconClass} />,
      items: menuOf(added.cosplay),
    },
  ];
}

/** Where the chosen step works, to choose another place. */
function useAreaOption(): readonly DropdownMenuOption[] {
  const t = useWords();
  const { area, setArea } = useStepArea();
  if (area === null) return [];
  return [
    {
      ...{ id: "area", label: t("step.area") },
      icon: <SquareDashed className={iconClass} />,
      items: PlaceKinds.map((kind) => {
        const Icon = LayerIcons[kind];
        return {
          ...{ id: kind, label: t(`graph.part.${kind}`) },
          icon: <Icon className={iconClass} />,
          onClick: () => setArea(kind),
          ...(kind === area && {
            endContent: <Check aria-hidden className={iconClass} />,
          }),
        };
      }),
    },
  ];
}

/** All that a menu on the chosen step offers. An empty branch is for adding. */
export function useStepOptions(
  first: readonly MenuAction[] = [],
): DropdownMenuOption[] {
  const t = useWords();
  const { id, name } = useAtomValue(chosenStepAtom);
  const added = useAddOptions(id);
  const area = useAreaOption();
  const changes = useStepChanges();
  return [
    ...menuOf(first),
    ...area,
    ...(name === null
      ? []
      : [
          {
            ...{ id: "add", label: t("graph.addAfter") },
            icon: <Plus className={iconClass} />,
            items: added,
          },
        ]),
    ...menuOf(changes),
  ];
}
