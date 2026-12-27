import type { LucideIcon } from "lucide-react";
import type { SearchEntry } from "../../lib/workspace/search";
import type { Sought } from "../../lib/workspace/sought-atoms";
import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { crop } from "@shikanime-studio/images";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  CheckCheck,
  ClipboardPaste,
  Image,
  Plus,
  Settings,
  Split,
  Undo2,
} from "lucide-react";
import {
  LayerIcons,
  PanelIcons,
  PlaceIcons,
  toolIcon,
  WorkspaceIcons,
} from "../../components/icons";
import { allToolsOf } from "../../components/workspace/workspace-tools";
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
import {
  lastSharedChangeAtom,
  undoAllAtom,
} from "../../lib/edits/together-atoms";
import { chooseAtom } from "../../lib/photos/chosen-atoms";
import { pluginsAtom } from "../../lib/plugins/plugin-atoms";
import {
  canBeIn,
  dockOf,
  Docks,
  isPanelOf,
  Panels,
} from "../../lib/workspace/panels";
import { soughtAtom, soughtGroup } from "../../lib/workspace/sought-atoms";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";
import {
  isEditGroup,
  modulesOf,
  workspaceOf,
  Workspaces,
} from "../../lib/workspace/workspaces";
import { useStepActions } from "../edits/useStepActions";
import { useGallery } from "../photos/useGallery";
import { useIsPhone } from "../useIsPhone";
import { useEditGroups } from "./useEditGroups";
import { usePanels } from "./usePanels";
import { useWorkspace } from "./useWorkspace";

/** The workspaces, their tools, and every slider of those. */
function useToolEntries(): readonly SearchEntry[] {
  const t = useWords();
  const modules = useModuleWords();
  const { open, openPlace } = useWorkspace();
  const { setOpen } = useEditGroups();
  const { show } = usePanels();
  const { files } = useGallery();
  const isPhone = useIsPhone();
  const showTool = useAtomSet(shownToolAtom);
  const seek = useAtomSet(soughtAtom);
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);
  const plugins = useAtomValue(pluginsAtom);

  const workspaces = Workspaces.map((id) => ({
    id: `workspace:${id}`,
    ...{ group: t("workspaces"), label: t(`workspace.${id}`) },
    icon: WorkspaceIcons[id],
    run: () => {
      open(id);
      if (isPhone || !isEditGroup(id)) return;
      setOpen(id, true);
      seek({ tool: soughtGroup(id) });
    },
  }));
  const places = isPhone
    ? []
    : [
        {
          id: "place:edit",
          ...{ group: t("workspaces"), label: t("place.edit") },
          icon: PlaceIcons.edit,
          run: () => openPlace("edit"),
        },
      ];
  if (files.length === 0) return [...places, ...workspaces];

  const goTo = (workspace: Workspace, sought: Sought) => {
    // A split has no settings. The whole photo always does.
    if (!layer) dispatch({ _tag: "select", id: GlobalLayerId });
    open(workspace);
    // It is all there is to see there.
    if (workspace === "export") return;
    if (isEditGroup(workspace)) setOpen(workspace, true);
    show(["tools"], true);
    showTool({ workspace, tool: sought.tool });
    // A phone shows one tool at a time, so it is on screen already.
    if (!isPhone || sought.param !== undefined) seek(sought);
  };
  const tools = Workspaces.flatMap((workspace) =>
    allToolsOf(workspace, plugins)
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
    Object.entries(plugin.params)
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
          const isForPhoto = plugin.kind === "lens" || !layer;
          dispatch({
            ...{ _tag: "adjust", module: plugin.id, param, value },
            layer: isForPhoto ? GlobalLayerId : layer.id,
          });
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
    ...history(active.edits).map((version) => ({
      id: `version:${version.id}`,
      ...{ group: t("panel.versions"), isSearchedOnly: true },
      label: words.version(active.edits, version),
      icon: PanelIcons.versions,
      detail:
        version.id === shown ? t("version.shownNow") : version.author?.name,
      run: () => dispatch({ _tag: "showVersion", version: version.id }),
    })),
  ];
}

/** Showing, hiding and moving panels. A phone has none. */
function usePanelEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { shown, show, arrangement, move } = usePanels();
  const { place } = useWorkspace();
  if (useIsPhone()) return [];
  return Panels.filter((panel) => isPanelOf(place, panel)).flatMap((panel) => {
    const name = t(`panel.${panel}`);
    const icon = PanelIcons[panel];
    return [
      {
        id: `panel:${panel}`,
        ...{ group: t("panels"), icon },
        label: t(shown[panel] ? "panel.hide" : "panel.show", { panel: name }),
        run: () => show([panel], !shown[panel]),
      },
      ...Docks.filter(
        (dock) => canBeIn(panel, dock) && dock !== dockOf(arrangement, panel),
      ).map((dock) => ({
        id: `panel:${panel}.${dock}`,
        ...{ group: t("panels"), icon, isSearchedOnly: true },
        label: t(`panel.move.${dock}`, { panel: name }),
        run: () => {
          move(panel, dock);
          show([panel], true);
        },
      })),
    ];
  });
}

/** Everything that the search can find and do now. */
export function useSearchEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { files, selectFile } = useGallery();
  const { workspace } = useSearch({ from: "/" });
  const navigate = useNavigate();
  return [
    ...useToolEntries(),
    ...useEditEntries(),
    ...usePanelEntries(),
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
      ...{ id: "settings", group: "Fade", label: t("fade.settings") },
      icon: Settings,
      run: () => void navigate({ to: "/settings", search: { workspace } }),
    },
  ];
}
