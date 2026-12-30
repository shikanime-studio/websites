import type { LucideIcon } from "lucide-react";
import type { SearchEntry } from "../../lib/workspace/search";
import type { Sought } from "../../lib/workspace/sought-atoms";
import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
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
  Stethoscope,
  Store,
  Undo2,
} from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import {
  canPasteAtom,
  copiedEditsAtom,
  pasteAtom,
} from "../../lib/edits/copied-atoms";
import { stepsIn } from "../../lib/edits/edit-graph";
import { GlobalLayerId, history, shownVersion } from "../../lib/edits/edits";
import {
  activeEditsAtom,
  editActionAtom,
  selectedLayerAtom,
  stackAtom,
} from "../../lib/edits/edits-atoms";
import { noteOn, pinnedVersions } from "../../lib/edits/marks";
import {
  lastSharedChangeAtom,
  undoAllAtom,
} from "../../lib/edits/together-atoms";
import { LayerIcons, toolIcon, WorkspaceIcons } from "../../lib/icons";
import { chooseAtom } from "../../lib/photos/chosen-atoms";
import { placesAtom, pluginsAtom } from "../../lib/plugins/plugin-atoms";
import { holdsPreview, spaceOf } from "../../lib/workspace/grid";
import {
  isChoosingLayoutAtom,
  savedLayoutsAtom,
} from "../../lib/workspace/layout-atoms";
import { nameIn } from "../../lib/workspace/panel-atoms";
import { soughtAtom, soughtGroup } from "../../lib/workspace/sought-atoms";
import { allToolsOf } from "../../lib/workspace/tools";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";
import {
  isEditGroup,
  isWorkspace,
  modulesOf,
  placeOf,
  workspaceOf,
  Workspaces,
} from "../../lib/workspace/workspaces";
import { useStepActions } from "../edits/useStepActions";
import { useOpenGuide } from "../guide/useOpenGuide";
import { useGallery } from "../photos/useGallery";
import { useIsPhone } from "../useIsPhone";
import { useEditGroups } from "./useEditGroups";
import { usePanelActions } from "./usePanelActions";
import { usePanels } from "./usePanels";
import { useTools } from "./useTools";
import { useTroubleshoot } from "./useTroubleshoot";
import { useWorkspace } from "./useWorkspace";

/** The workspaces, their tools, and every slider of those. */
function useToolEntries(): readonly SearchEntry[] {
  const t = useWords();
  const modules = useModuleWords();
  const { open, openPlace } = useWorkspace();
  const { setOpen } = useEditGroups();
  const { change } = usePanels();
  const { files } = useGallery();
  const isPhone = useIsPhone();
  const showTool = useAtomSet(shownToolAtom);
  const seek = useAtomSet(soughtAtom);
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);
  const plugins = useAtomValue(pluginsAtom);
  const allPlaces = useAtomValue(placesAtom);
  const allTools = useTools();

  const workspaces = Workspaces.map((id) => ({
    id: `workspace:${id}`,
    ...{ group: t("workspaces"), label: t(`workspace.${id}`) },
    icon: WorkspaceIcons[id],
    run: () => {
      open(id);
      if (isPhone || !isEditGroup(id)) return;
      setOpen(id, true);
      change({ _tag: "reveal", place: placeOf(id), id });
      seek({ tool: soughtGroup(id) });
    },
  }));
  // The Library is a workspace as well. A phone has only those.
  const places = allPlaces
    .filter(({ id }) => !isPhone && !isWorkspace(id))
    .map(({ id, title, icon }) => ({
      id: `place:${id}`,
      ...{ group: t("workspaces"), label: t(title), icon },
      run: () => openPlace(id),
    }));
  if (files.length === 0) return [...places, ...workspaces];

  const goTo = (workspace: Workspace, sought: Sought) => {
    // A split has no settings. The whole photo always does.
    if (!layer) dispatch({ _tag: "select", id: GlobalLayerId });
    open(workspace);
    // It is all there is to see there.
    if (workspace === "export") return;
    if (isEditGroup(workspace)) setOpen(workspace, true);
    // The step is with the tools, also when all groups are pulled out.
    const isInGroup = isEditGroup(workspace) && sought.tool !== "step";
    change({
      _tag: "reveal",
      place: placeOf(workspace),
      id: isInGroup ? workspace : "tools",
    });
    showTool({ workspace, tool: sought.tool });
    // A phone shows one tool at a time, so it is on screen already.
    if (!isPhone || sought.param !== undefined) seek(sought);
  };
  const tools = Workspaces.flatMap((workspace) =>
    allToolsOf(workspace, allTools)
      .filter(({ isForPhone }) => isPhone || !isForPhone)
      .map(({ id, label }) => ({
        id: `tool:${workspace}.${id}`,
        ...{ group: t("panel.tools"), detail: t(`workspace.${workspace}`) },
        label: typeof label === "string" ? t(label) : modules.label(label),
        icon: toolIcon(id),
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
  const choose = useAtomSet(chooseAtom);
  const undoAll = useAtomSet(undoAllAtom);
  const canUndoAll = useAtomValue(lastSharedChangeAtom) !== null;
  if (!active) return [];

  const does = (
    label: string,
    icon: LucideIcon,
    run: () => void,
    isOffered = true,
  ): readonly SearchEntry[] =>
    isOffered
      ? [{ id: `do:${label}`, group: t("search.edit"), label, icon, run }]
      : [];
  const { id: shown } = shownVersion(active.edits);
  // Those of this fork, and what is pinned in the others.
  const versions = new Set([
    ...history(active.edits),
    ...pinnedVersions(active.edits),
  ]);
  return [
    ...actions.flatMap(({ label, icon, run, isDisabled }) =>
      does(label, icon, run, !isDisabled),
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
      icon: "branches" in step ? Split : LayerIcons[step.mask.kind],
      run: () => dispatch({ _tag: "select", id: step.id }),
    })),
    ...Array.from(versions, (version) => ({
      id: `version:${version.id}`,
      ...{ group: t("panel.versions"), isSearchedOnly: true },
      label: words.version(active.edits, version),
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
  const { place, panels, isShown, grid, change } = usePanels();
  const actionsOf = usePanelActions();
  const saved = useAtomValue(savedLayoutsAtom)[place]?.saved ?? [];
  const choose = useAtomSet(isChoosingLayoutAtom);
  if (useIsPhone()) return [];
  const group = t("panels");
  return [
    ...panels.flatMap((panel): readonly SearchEntry[] => {
      const { id } = panel;
      const { title, icon } = nameIn(panel, place);
      const isOpen = isShown(panel);
      const name = { panel: t(title) };
      const space = spaceOf(grid, id);
      // Within another panel, it is not there to be hidden by itself, and next
      // to the preview it can't be.
      const canSwitch = space && !(isOpen && holdsPreview(space));
      const switches: readonly SearchEntry[] = [
        {
          ...{ id: `panel:${id}`, group, icon },
          label: t(isOpen ? "panel.hide" : "panel.show", name),
          run: () =>
            change(
              isOpen
                ? { _tag: "fold", place, ids: [id], isFolded: true }
                : { _tag: "reveal", place, id },
            ),
        },
      ];
      return [
        ...(canSwitch ? switches : []),
        ...actionsOf(panel).map((action) => ({
          ...{ ...action, id: `panel:${action.id}` },
          ...{ group, icon, isSearchedOnly: true },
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
      run: () => choose(true),
    },
    ...saved.map(({ name }) => ({
      ...{ id: `layout:${name}`, group, icon: LayoutDashboard },
      ...{ label: t("layout.use", { name }), isSearchedOnly: true },
      run: () => change({ _tag: "use", place, name }),
    })),
  ];
}

/** The pages of the guide, by what they are about. */
function useGuideEntries(): readonly SearchEntry[] {
  const t = useWords();
  const open = useOpenGuide();
  return Pages.all.map(({ path, title }) => ({
    id: `guide:${path}`,
    ...{ group: t("guide"), label: title, isSearchedOnly: true },
    icon: BookOpen,
    run: () => open({ path }),
  }));
}

/** Everything that the search can find and do now. */
export function useSearchEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { files, selectFile } = useGallery();
  const { workspace } = useSearch({ from: "/" });
  const navigate = useNavigate();
  const words = useStudioWords();
  const troubleshoot = useTroubleshoot();
  return [
    ...useToolEntries(),
    ...useEditEntries(),
    ...usePanelEntries(),
    ...useGuideEntries(),
    ...files.map(({ name }, index) => ({
      id: `photo:${name}`,
      ...{ group: t("photos"), label: name, isSearchedOnly: true },
      icon: Image,
      run: () => selectFile(index),
    })),
    {
      ...{ id: "projects", group: "Fade", label: t("fade.projects") },
      icon: toolIcon("project"),
      run: () => void navigate({ to: "/projects" }),
    },
    {
      ...{ id: "new-project", group: "Fade", label: t("project.new") },
      icon: Plus,
      run: () => void navigate({ to: "/projects", search: { new: true } }),
    },
    {
      ...{ id: "plugins", group: "Fade", label: t("plugins.manage") },
      icon: Puzzle,
      run: () => void navigate({ to: "/plugins", search: { workspace } }),
    },
    {
      ...{ id: "marketplace", group: "Fade", label: t("plugins.marketplace") },
      icon: Store,
      run: () =>
        void navigate({
          to: "/plugins",
          search: { workspace, show: "marketplace" },
        }),
    },
    {
      ...{ id: "compatibility", group: "Fade", label: t("compat") },
      icon: Stethoscope,
      run: () =>
        void navigate({
          to: "/settings",
          search: { workspace },
          hash: "compatibility",
        }),
    },
    {
      ...{ id: "troubleshooting", group: "Fade", label: t("trouble") },
      icon: Bug,
      run: troubleshoot,
    },
    {
      ...{ id: "shortcuts", group: "Fade", label: t("shortcuts") },
      icon: Keyboard,
      run: () =>
        void navigate({
          to: "/settings",
          search: { workspace },
          hash: "shortcuts",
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
      run: () => void navigate({ to: "/settings", search: { workspace } }),
    },
  ];
}
