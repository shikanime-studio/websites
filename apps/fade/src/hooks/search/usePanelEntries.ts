import type { SearchEntry } from "../../lib/workspace/search-entry";
import { useAtomSet } from "@effect/atom-react";
import { holdsPreview, spaceOf } from "@shikanime-studio/design/tiles/grid";
import { LayoutDashboard, RotateCcw } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { isShowingDesksAtom } from "../../lib/desks/desk-atoms";
import { useDesks } from "../desks/useDesks";
import { useStarts } from "../desks/useStarts";
import { useWhereabouts } from "../pointing/useWhereabouts";
import { useIsPhone } from "../useIsPhone";
import { usePanelActions } from "../workspace/usePanelActions";
import { usePanels } from "../workspace/usePanels";

type Panel = ReturnType<typeof usePanels>["panels"][number];

/** Showing a panel, hiding it, and what else can be done with it. */
function useOnePanel() {
  const t = useWords();
  const titleOf = useTitles();
  const { place, isShown, grid, change, nameOf } = usePanels();
  const actionsOf = usePanelActions();
  const where = useWhereabouts();
  const group = t("panels");
  return (panel: Panel): readonly SearchEntry[] => {
    const { id } = panel;
    const { title, icon } = nameOf(panel);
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

/** All workspaces, the others to go to, and the ways to start one. */
function useDeskEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { lastUsed, current, go } = useDesks();
  const starts = useStarts();
  const show = useAtomSet(isShowingDesksAtom);
  const where = useWhereabouts();
  const shared = { group: t("workspaces"), icon: LayoutDashboard };
  const others = lastUsed.filter(({ desk }) => desk.id !== current?.id);
  return [
    {
      ...{ ...shared, id: "workspaces", label: t("desk.all") },
      where: where.key("workspaces"),
      run: () => show(true),
    },
    ...others.map(({ desk, name }) => ({
      ...{ ...shared, id: `desk:${desk.id}`, label: t("desk.go", { name }) },
      run: () => go(desk),
    })),
    ...starts.map(({ id, name, run }) => ({
      ...{ ...shared, id: `start:${id}`, isSearchedOnly: true, run },
      label: t("desk.start", { name }),
    })),
  ];
}

/** Showing, hiding and moving panels. A phone has none. */
export function usePanelEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { place, panels, change } = usePanels();
  const entriesOf = useOnePanel();
  const desks = useDeskEntries();
  if (useIsPhone()) return [];
  return [
    ...panels.flatMap(entriesOf),
    {
      ...{ id: "panels:reset", group: t("panels"), icon: RotateCcw },
      ...{ label: t("panel.reset"), isSearchedOnly: true },
      run: () => change({ _tag: "reset", place }),
    },
    ...desks,
  ];
}
