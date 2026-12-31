import type { LucideIcon } from "lucide-react";
import type { Whereabouts } from "../../lib/pointing/whereabouts";
import type { SearchEntry } from "../../lib/workspace/search";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { GuideAddress } from "@shikanime-studio/foundation/guide";
import { Spot } from "@shikanime-studio/guide";
import * as Pages from "@shikanime-studio/guide/pages";
import { crop, slidersOf } from "@shikanime-studio/images";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  BookOpen,
  Bug,
  CheckCheck,
  ClipboardPaste,
  History,
  Image,
  Keyboard,
  LayoutDashboard,
  Megaphone,
  Plus,
  Puzzle,
  RotateCcw,
  Settings,
  Split,
  Store,
  Undo2,
  WandSparkles,
} from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { useTitles } from "../../i18n/titles";
import { isAskOpenAtom } from "../../lib/ask/ask-atoms";
import {
  canPasteAtom,
  copiedEditsAtom,
  pasteAtom,
} from "../../lib/edits/copied-atoms";
import { stepsIn } from "../../lib/edits/edit-graph";
import { history, shownVersion } from "../../lib/edits/edits";
import {
  activeEditsAtom,
  editActionAtom,
  stackAtom,
} from "../../lib/edits/edits-atoms";
import { noteOn, pinnedVersions } from "../../lib/edits/marks";
import {
  lastSharedChangeAtom,
  undoAllAtom,
} from "../../lib/edits/together-atoms";
import {
  groupIcon,
  LayerIcons,
  toolIcon,
  WorkspaceIcons,
} from "../../lib/icons";
import { chooseAtom } from "../../lib/photos/chosen-atoms";
import { placesAtom, pluginsAtom } from "../../lib/plugins/plugin-atoms";
import { holdsPreview, spaceOf } from "../../lib/workspace/grid";
import { askedGroupAtom } from "../../lib/workspace/group-atoms";
import {
  isChoosingLayoutAtom,
  savedLayoutsAtom,
} from "../../lib/workspace/layout-atoms";
import { nameIn } from "../../lib/workspace/panel-atoms";
import { soughtAtom, soughtGroup } from "../../lib/workspace/sought-atoms";
import { canChange, isOwnGroup } from "../../lib/workspace/tool-groups";
import { allToolsOf } from "../../lib/workspace/tools";
import {
  isEditGroup,
  isWorkspace,
  modulesOf,
  workspaceOf,
  Workspaces,
} from "../../lib/workspace/workspaces";
import { useStepActions } from "../edits/useStepActions";
import { useGallery } from "../photos/useGallery";
import { useWhereabouts } from "../pointing/useWhereabouts";
import { useIsPhone } from "../useIsPhone";
import { useGoToTool } from "./useGoToTool";
import { useGroupTitle } from "./useGroupTitle";
import { usePanelActions } from "./usePanelActions";
import { usePanels } from "./usePanels";
import { NewGroup } from "./useToolDrag";
import { useToolGroups } from "./useToolGroups";
import { useTools } from "./useTools";
import { useTroubleshoot } from "./useTroubleshoot";
import { useWorkspace } from "./useWorkspace";

/** The workspaces, their tools, and every slider of those. */
function useToolEntries(): readonly SearchEntry[] {
  const t = useWords();
  const modules = useModuleWords();
  const { open, openPlace } = useWorkspace();
  const titleOf = useTitles();
  const { show } = useToolGroups();
  const { files } = useGallery();
  const isPhone = useIsPhone();
  const seek = useAtomSet(soughtAtom);
  const goTo = useGoToTool();
  const dispatch = useAtomSet(editActionAtom);
  const plugins = useAtomValue(pluginsAtom);
  const allPlaces = useAtomValue(placesAtom);
  const allTools = useTools();
  const where = useWhereabouts();

  const workspaces = Workspaces.map((id) => ({
    id: `workspace:${id}`,
    ...{ group: t("workspaces"), label: t(`workspace.${id}`) },
    icon: WorkspaceIcons[id],
    where: isEditGroup(id) ? where.panel(id) : where.place(id),
    run: () => {
      if (isPhone || !isEditGroup(id)) {
        open(id);
        return;
      }
      show(id);
      seek({ tool: soughtGroup(id) });
    },
  }));
  // The Library is a workspace as well. A phone has only those.
  const places = allPlaces
    .filter(({ id }) => !isPhone && !isWorkspace(id))
    .map(({ id, title, icon }) => ({
      id: `place:${id}`,
      ...{ group: t("workspaces"), label: t(title), icon },
      where: where.place(id),
      run: () => openPlace(id),
    }));
  if (files.length === 0) return [...places, ...workspaces];

  const tools = Workspaces.flatMap((workspace) =>
    allToolsOf(workspace, allTools)
      .filter(({ isForPhone }) => isPhone || !isForPhone)
      .map(({ id, label }) => ({
        id: `tool:${workspace}.${id}`,
        ...{ group: t("panel.tools"), detail: t(`workspace.${workspace}`) },
        label: titleOf(label),
        icon: toolIcon(id),
        where: where.tool(workspace, id),
        run: () => goTo(workspace, { tool: id }),
      })),
  );
  const sliders = Workspaces.flatMap((workspace) =>
    modulesOf(workspace, plugins),
  ).flatMap((plugin) =>
    slidersOf(plugin)
      // The sides of a crop are dragged, and turns have buttons.
      .filter(([param]) => plugin.id !== crop.id || param === "angle")
      .map(([param, { group, min, max }]) => ({
        id: `slider:${plugin.id}.${param}`,
        ...{ group: t("search.sliders"), range: { min, max } },
        label: modules.param(plugin, param),
        icon: toolIcon(plugin.id),
        detail: group
          ? t("search.inGroup", {
              module: modules.label(plugin),
              group: modules.group(group),
            })
          : modules.label(plugin),
        isSearchedOnly: true,
        where: where.tool(workspaceOf(plugin), plugin.id, param),
        run: (value?: number) => {
          goTo(workspaceOf(plugin), { tool: plugin.id, param });
          if (value === undefined) return;
          if (plugin.id === crop.id) {
            dispatch({ _tag: "crop", patch: { angle: value } });
            return;
          }
          dispatch({ _tag: "adjust", module: plugin.id, param, value });
        },
      })),
  );
  return [...places, ...workspaces, ...tools, ...sliders];
}

/** The groups that people made, and what makes more of them. A phone has none. */
function useGroupEntries(): readonly SearchEntry[] {
  const t = useWords();
  const titleOf = useTitles();
  const groupTitle = useGroupTitle();
  const { groups, inside, show, standAlone } = useToolGroups();
  const { change } = usePanels();
  const ask = useAtomSet(askedGroupAtom);
  const seek = useAtomSet(soughtAtom);
  const tools = useTools();
  const { files } = useGallery();
  const where = useWhereabouts();
  if (useIsPhone() || files.length === 0) return [];
  const group = t("groups");
  return [
    ...groups
      .filter(({ id }) => !isOwnGroup(id))
      .map((own) => ({
        ...{ id: `group:${own.id}`, group, label: groupTitle(own) },
        icon: groupIcon(own),
        where: where.panel(own.id),
        run: () => {
          show(own.id);
          seek({ tool: soughtGroup(own.id) });
        },
      })),
    {
      ...{ id: "groups:new", group, label: t("groups.new"), icon: Plus },
      where: where.panel(NewGroup),
      run: () => ask({ isNew: true, tools: [] }),
    },
    // What a drag does with a mouse.
    ...inside.map((one) => ({
      ...{ id: `out:${one.id}`, group, icon: groupIcon(one) },
      label: t("panel.pullOut", { panel: groupTitle(one) }),
      isSearchedOnly: true,
      where: where.panel(one.id),
      run: () =>
        change({
          ...{ _tag: "move", place: "edit", ids: [one.id] },
          spot: { _tag: "beside", panel: "tools", side: "bottom" },
        }),
    })),
    ...groups
      .filter(({ id, tools: held }) => canChange(id) && held.length > 1)
      .flatMap(({ tools: held }) => tools.filter(({ id }) => held.includes(id)))
      .map(({ id, label }) => ({
        ...{ id: `alone:${id}`, group, icon: toolIcon(id) },
        label: t("panel.pullOut", { panel: titleOf(label) }),
        isSearchedOnly: true,
        where: where.tool("color", id),
        run: () =>
          standAlone(id, { _tag: "beside", panel: "tools", side: "bottom" }),
      })),
  ];
}

/** What is in the edit: its steps, its versions, and what can be done to it. */
function useEditEntries(): readonly SearchEntry[] {
  const t = useWords();
  const words = useEditWords();
  const active = useAtomValue(activeEditsAtom);
  const graph = useAtomValue(stackAtom);
  const dispatch = useAtomSet(editActionAtom);
  const actions = useStepActions();
  const copy = useAtomSet(copiedEditsAtom);
  const paste = useAtomSet(pasteAtom);
  const canPaste = useAtomValue(canPasteAtom);
  const openBar = useAtomSet(isAskOpenAtom);
  const { place, panel, change } = usePanels();
  const { open } = useWorkspace();
  const isPhone = useIsPhone();
  const openAsk = () => {
    if (isPhone) {
      openBar(true);
      return;
    }
    // The Library has no panel to ask in.
    const isHere = panel("ask") !== undefined;
    if (!isHere) open("color");
    change({ _tag: "reveal", place: isHere ? place : "edit", id: "ask" });
  };
  const choose = useAtomSet(chooseAtom);
  const undoAll = useAtomSet(undoAllAtom);
  const canUndoAll = useAtomValue(lastSharedChangeAtom) !== null;
  const where = useWhereabouts();
  if (!active) return [];

  const does = (
    label: string,
    icon: LucideIcon,
    run: () => void,
    isOffered = true,
    at: Whereabouts = [],
  ): readonly SearchEntry[] =>
    isOffered
      ? [
          {
            id: `do:${label}`,
            group: t("search.edit"),
            label,
            icon,
            where: at,
            run,
          },
        ]
      : [];
  const { id: shown } = shownVersion(active.edits);
  // Those of this fork, and what is pinned in the others.
  const versions = new Set([
    ...history(active.edits),
    ...pinnedVersions(active.edits),
  ]);
  return [
    ...actions.flatMap(({ label, icon, run, isDisabled }) =>
      does(label, icon, run, !isDisabled, where.panel("steps")),
    ),
    ...does(
      t("ask"),
      WandSparkles,
      openAsk,
      true,
      isPhone ? where.key("ask") : where.panel("ask"),
    ),
    ...does(t("copy"), toolIcon("copy"), copy),
    ...does(t("copy.pasteEdits"), ClipboardPaste, paste, canPaste),
    ...does(t("chosen.all"), CheckCheck, () => choose("all")),
    ...does(t("chosen.undoAll"), Undo2, undoAll, canUndoAll),
    ...stepsIn(graph).map((step) => ({
      id: `step:${step.id}`,
      ...{
        group: t("panel.steps"),
        label: words.step(step.name),
        isSearchedOnly: true,
      },
      where: where.step(step.id),
      icon: "branches" in step ? Split : LayerIcons[step.mask.kind],
      run: () => dispatch({ _tag: "select", id: step.id }),
    })),
    ...Array.from(versions, (version) => ({
      id: `version:${version.id}`,
      ...{ group: t("panel.versions"), isSearchedOnly: true },
      label: words.version(active.edits, version),
      where: where.version(version.id),
      icon: History,
      detail:
        version.id === shown
          ? t("version.shownNow")
          : noteOn(active.edits, version.id) || version.author?.name,
      run: () => dispatch({ _tag: "showVersion", version: version.id }),
    })),
  ];
}

/** Showing, hiding and moving panels. A phone has none. */
function usePanelEntries(): readonly SearchEntry[] {
  const t = useWords();
  const titleOf = useTitles();
  const { place, seen, isShown, grid, change, hasRoomFor } = usePanels();
  const actionsOf = usePanelActions();
  const layouts = useAtomValue(savedLayoutsAtom)[place];
  const choose = useAtomSet(isChoosingLayoutAtom);
  const where = useWhereabouts();
  if (useIsPhone()) return [];
  const group = t("panels");
  return [
    ...seen.flatMap((panel): readonly SearchEntry[] => {
      const { id } = panel;
      const { title, icon } = nameIn(panel, place);
      const isOpen = isShown(panel);
      const name = { panel: titleOf(title) };
      const space = spaceOf(grid, id);
      // Within another panel, it is not there to be hidden by itself, and next
      // to the preview it can't be.
      const canSwitch = space && !(isOpen && holdsPreview(space));
      const switches: readonly SearchEntry[] = [
        {
          ...{ id: `panel:${id}`, group, icon },
          label: t(isOpen ? "panel.hide" : "panel.show", name),
          where: where.panel(id),
          run: () =>
            change(
              isOpen
                ? { _tag: "fold", place, ids: [id], isFolded: true }
                : { _tag: "reveal", place, id },
            ),
        },
      ];
      const itself: readonly SearchEntry[] = [
        {
          ...{ id: `at:${id}`, group, icon, label: name.panel },
          isSearchedOnly: true,
          where: where.panel(id),
          run: () => change({ _tag: "reveal", place, id }),
        },
      ];
      return [
        ...(space ? itself : []),
        ...(canSwitch ? switches : []),
        ...actionsOf(panel).map((action) => ({
          ...{ ...action, id: `panel:${action.id}` },
          ...{ group, icon, isSearchedOnly: true },
          where: where.panel(id),
        })),
      ];
    }),
    {
      ...{ id: "panels:reset", group, icon: RotateCcw },
      ...{ label: t("panel.reset"), isSearchedOnly: true },
      run: () => change({ _tag: "reset", place }),
    },
    {
      ...{ id: "layouts", group, icon: LayoutDashboard },
      ...{ label: t("layouts"), isSearchedOnly: true },
      where: where.key("layouts"),
      run: () => choose(true),
    },
    ...(layouts?.ready ?? [])
      .filter(({ startsIn }) => hasRoomFor(startsIn))
      .map(({ id, title }) => ({
        ...{ id: `readyLayout:${id}`, group, icon: LayoutDashboard },
        label: t("layout.use", { name: t(title) }),
        isSearchedOnly: true,
        run: () => change({ _tag: "ready", place, id }),
      })),
    ...(layouts?.saved ?? []).map(({ name }) => ({
      ...{ id: `layout:${name}`, group, icon: LayoutDashboard },
      ...{ label: t("layout.use", { name }), isSearchedOnly: true },
      run: () => change({ _tag: "use", place, name }),
    })),
  ];
}

/** The pages of the guide, by what they are about. */
function useGuideEntries(): readonly SearchEntry[] {
  const t = useWords();
  const navigate = useNavigate();
  return Pages.all.map(({ path, title }) => ({
    id: `guide:${path}`,
    ...{ group: t("guide"), label: title, isSearchedOnly: true },
    icon: BookOpen,
    run: () => void navigate({ href: Spot.toAddress(GuideAddress, { path }) }),
  }));
}

/** Everything that the search can find and do now. */
export function useSearchEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { files, selectFile } = useGallery();
  const { workspace } = useSearch({ from: "/project/{-$project}" });
  const navigate = useNavigate();
  const words = useStudioWords();
  const troubleshoot = useTroubleshoot();
  const where = useWhereabouts();
  return [
    ...useToolEntries(),
    ...useGroupEntries(),
    ...useEditEntries(),
    ...usePanelEntries(),
    ...useGuideEntries(),
    ...files.map(({ name }, index) => ({
      id: `photo:${name}`,
      ...{ group: t("photos"), label: name, isSearchedOnly: true },
      icon: Image,
      where: where.photo(name),
      run: () => selectFile(index),
    })),
    {
      ...{ id: "projects", group: "Fade", label: t("fade.projects") },
      icon: toolIcon("project"),
      where: where.page("/"),
      run: () => void navigate({ to: "/" }),
    },
    {
      ...{ id: "new-project", group: "Fade", label: t("project.new") },
      icon: Plus,
      where: where.page("/"),
      run: () => void navigate({ to: "/", search: { new: true } }),
    },
    {
      ...{ id: "plugins", group: "Fade", label: t("plugins") },
      icon: Puzzle,
      where: where.page("/modules"),
      run: () => void navigate({ to: "/modules", search: { workspace } }),
    },
    {
      ...{ id: "marketplace", group: "Fade", label: t("plugins.look") },
      icon: Store,
      where: where.page("/modules"),
      run: () =>
        void navigate({
          to: "/modules",
          search: { workspace, tags: ["new"] },
        }),
    },
    {
      ...{ id: "troubleshooting", group: "Fade", label: t("trouble") },
      icon: Bug,
      where: where.panel("troubleshooting"),
      run: troubleshoot,
    },
    {
      ...{ id: "shortcuts", group: "Fade", label: t("shortcuts") },
      icon: Keyboard,
      where: where.page("/settings"),
      run: () =>
        void navigate({
          to: "/settings",
          search: { workspace, section: "shortcuts" },
        }),
    },
    {
      ...{ id: "whats-new", group: "Fade", label: words.whatsNew },
      icon: Megaphone,
      run: () => void navigate({ to: "/whats-new", search: { workspace } }),
    },
    {
      ...{ id: "settings", group: "Fade", label: t("fade.settings") },
      icon: Settings,
      where: where.page("/settings"),
      run: () => void navigate({ to: "/settings", search: { workspace } }),
    },
  ];
}
