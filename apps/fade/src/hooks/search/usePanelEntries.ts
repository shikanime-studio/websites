import type { SearchEntry } from "../../lib/workspace/search-entry";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { holdsPreview, spaceOf } from "@shikanime-studio/design/tiles/grid";
import { LayoutDashboard, RotateCcw } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import {
  isChoosingLayoutAtom,
  savedLayoutsAtom,
} from "../../lib/workspace/layout-atoms";
import { nameIn } from "../../lib/workspace/panel-atoms";
import { useWhereabouts } from "../pointing/useWhereabouts";
import { useIsPhone } from "../useIsPhone";
import { usePanelActions } from "../workspace/usePanelActions";
import { usePanels } from "../workspace/usePanels";

type Panel = ReturnType<typeof usePanels>["seen"][number];

/** Showing a panel, hiding it, and what else can be done with it. */
function useOnePanel() {
  const t = useWords();
  const titleOf = useTitles();
  const { place, isShown, grid, change } = usePanels();
  const actionsOf = usePanelActions();
  const where = useWhereabouts();
  const group = t("panels");
  return (panel: Panel): readonly SearchEntry[] => {
    const { id } = panel;
    const { title, icon } = nameIn(panel, place);
    const isOpen = isShown(panel);
    const name = { panel: titleOf(title) };
    const space = spaceOf(grid, id);
    const shared = { group, icon, where: where.panel(id) };
    const reveal = () => change({ _tag: "reveal", place, id });
    const fold = () =>
      change({ _tag: "fold", place, ids: [id], isFolded: true });
    const itself = {
      ...{ ...shared, id: `at:${id}`, label: name.panel, run: reveal },
      isSearchedOnly: true,
    };
    const toggle = {
      ...{ ...shared, id: `panel:${id}`, run: isOpen ? fold : reveal },
      label: t(isOpen ? "panel.hide" : "panel.show", name),
    };
    // Within another panel, it is not there to be hidden by itself, and next to
    // the preview it can't be.
    const canSwitch = space && !(isOpen && holdsPreview(space));
    return [
      ...(space ? [itself] : []),
      ...(canSwitch ? [toggle] : []),
      ...actionsOf(panel).map((action) => ({
        ...{ ...action, ...shared, id: `panel:${action.id}` },
        isSearchedOnly: true,
      })),
    ];
  };
}

/** The layouts that Fade has and those that were saved. */
function useLayoutEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { place, change, hasRoomFor } = usePanels();
  const layouts = useAtomValue(savedLayoutsAtom)[place];
  const choose = useAtomSet(isChoosingLayoutAtom);
  const where = useWhereabouts();
  const shared = {
    ...{ group: t("panels"), icon: LayoutDashboard, isSearchedOnly: true },
  };
  return [
    {
      ...{ ...shared, id: "layouts", label: t("layouts") },
      where: where.key("layouts"),
      run: () => choose(true),
    },
    ...(layouts?.ready ?? [])
      .filter(({ startsIn }) => hasRoomFor(startsIn))
      .map(({ id, title }) => ({
        ...{ ...shared, id: `readyLayout:${id}` },
        label: t("layout.use", { name: t(title) }),
        run: () => change({ _tag: "ready", place, id }),
      })),
    ...(layouts?.saved ?? []).map(({ name }) => ({
      ...{ ...shared, id: `layout:${name}` },
      label: t("layout.use", { name }),
      run: () => change({ _tag: "use", place, name }),
    })),
  ];
}

/** Showing, hiding and moving panels. A phone has none. */
export function usePanelEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { place, seen, change } = usePanels();
  const entriesOf = useOnePanel();
  const layouts = useLayoutEntries();
  if (useIsPhone()) return [];
  return [
    ...seen.flatMap(entriesOf),
    {
      ...{ id: "panels:reset", group: t("panels"), icon: RotateCcw },
      ...{ label: t("panel.reset"), isSearchedOnly: true },
      run: () => change({ _tag: "reset", place }),
    },
    ...layouts,
  ];
}
