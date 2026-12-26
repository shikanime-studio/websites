import type { SearchEntry } from "../lib/search";
import type { Sought } from "../lib/sought-atoms";
import type { Workspace } from "../lib/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { crop } from "@shikanime-studio/images";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { allToolsOf } from "../components/workspace-tools";
import { canPasteAtom, copiedEditsAtom, pasteAtom } from "../lib/copied-atoms";
import { isDriveConnectedAtom } from "../lib/drive-atoms";
import { stepsIn } from "../lib/edit-graph";
import { GlobalLayerId, history, shownVersion } from "../lib/edits";
import {
  activeEditsAtom,
  editActionAtom,
  selectedLayerAtom,
  stackAtom,
} from "../lib/edits-atoms";
import { canBeIn, dockOf, Docks, PanelLabels, Panels } from "../lib/panels";
import { soughtAtom } from "../lib/sought-atoms";
import { shownToolAtom } from "../lib/workspace-atoms";
import {
  modulesOf,
  WorkspaceLabels,
  workspaceOf,
  Workspaces,
} from "../lib/workspaces";
import { useDirectory } from "./useDirectory";
import { useGallery } from "./useGallery";
import { useIsPhone } from "./useIsPhone";
import { useModal } from "./useModal";
import { usePanels } from "./usePanels";
import { useStepActions } from "./useStepActions";
import { useWorkspace } from "./useWorkspace";

/** The workspaces, their tools, and every slider of those. */
function useToolEntries(): readonly SearchEntry[] {
  const { open } = useWorkspace();
  const { show } = usePanels();
  const { files } = useGallery();
  const isPhone = useIsPhone();
  const showTool = useAtomSet(shownToolAtom);
  const seek = useAtomSet(soughtAtom);
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);

  const workspaces = Workspaces.map((id) => ({
    id: `workspace:${id}`,
    ...{ group: "Workspaces", label: WorkspaceLabels[id] },
    run: () => open(id),
  }));
  if (files.length === 0) return workspaces;

  const goTo = (workspace: Workspace, sought: Sought) => {
    // A split has no settings. The whole photo always does.
    if (!layer) dispatch({ _tag: "select", id: GlobalLayerId });
    open(workspace);
    show(["tools"], true);
    showTool({ workspace, tool: sought.tool });
    // A phone shows one tool at a time, so it is on screen already.
    if (!isPhone || sought.param !== undefined) seek(sought);
  };
  const tools = Workspaces.flatMap((workspace) =>
    allToolsOf(workspace).map(({ id, label }) => ({
      id: `tool:${workspace}.${id}`,
      ...{ group: "Tools", label, detail: WorkspaceLabels[workspace] },
      run: () => goTo(workspace, { tool: id }),
    })),
  );
  const sliders = Workspaces.flatMap(modulesOf).flatMap((plugin) =>
    Object.entries(plugin.params)
      // The sides of a crop are dragged, and turns have buttons.
      .filter(([param]) => plugin.id !== crop.id || param === "angle")
      .map(([param, { label, group, min, max }]) => ({
        id: `slider:${plugin.id}.${param}`,
        ...{ group: "Sliders", label, range: { min, max } },
        detail: group ? `${plugin.label}, ${group}` : plugin.label,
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
  return [...workspaces, ...tools, ...sliders];
}

/** What is in the edit: its steps, its versions, and what can be done to it. */
function useEditEntries(): readonly SearchEntry[] {
  const active = useAtomValue(activeEditsAtom);
  const graph = useAtomValue(stackAtom);
  const dispatch = useAtomSet(editActionAtom);
  const actions = useStepActions();
  const copy = useAtomSet(copiedEditsAtom);
  const paste = useAtomSet(pasteAtom);
  const canPaste = useAtomValue(canPasteAtom);
  if (!active) return [];

  const does = (
    label: string,
    run: () => void,
    isOffered = true,
  ): readonly SearchEntry[] =>
    isOffered ? [{ id: `do:${label}`, group: "Edit", label, run }] : [];
  const { id: shown } = shownVersion(active.edits);
  return [
    ...actions.flatMap(({ label, run, isDisabled }) =>
      does(label, run, !isDisabled),
    ),
    ...does("Copy edits", copy),
    ...does("Paste edits", paste, canPaste),
    ...stepsIn(graph).map(({ id, name }) => ({
      id: `step:${id}`,
      ...{ group: "Steps", label: name, isSearchedOnly: true },
      run: () => dispatch({ _tag: "select", id }),
    })),
    ...history(active.edits).map(({ id, label, author }) => ({
      id: `version:${id}`,
      ...{ group: "Versions", label, isSearchedOnly: true },
      detail: id === shown ? "Shown now" : author?.name,
      run: () => dispatch({ _tag: "showVersion", version: id }),
    })),
  ];
}

/** Showing, hiding and moving panels. A phone has none. */
function usePanelEntries(): readonly SearchEntry[] {
  const { shown, show, arrangement, move } = usePanels();
  if (useIsPhone()) return [];
  return Panels.flatMap((panel) => {
    const name = PanelLabels[panel];
    const verb = shown[panel] ? "Hide" : "Show";
    return [
      {
        id: `panel:${panel}`,
        ...{ group: "Panels", label: `${verb} ${name}` },
        run: () => show([panel], !shown[panel]),
      },
      ...Docks.filter(
        (dock) => canBeIn(panel, dock) && dock !== dockOf(arrangement, panel),
      ).map((dock) => ({
        id: `panel:${panel}.${dock}`,
        ...{ group: "Panels", isSearchedOnly: true },
        label: `Move ${name} to the ${dock}`,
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
  const { files, selectFile } = useGallery();
  const { select, canOpenFolders } = useDirectory();
  const isDriveConnected = useAtomValue(isDriveConnectedAtom);
  const { setModal } = useModal();
  const { workspace } = useSearch({ from: "/" });
  const navigate = useNavigate();
  return [
    ...useToolEntries(),
    ...useEditEntries(),
    ...usePanelEntries(),
    ...files.map(({ name }, index) => ({
      id: `photo:${name}`,
      ...{ group: "Photos", label: name, isSearchedOnly: true },
      run: () => selectFile(index),
    })),
    {
      ...{ id: "open", group: "Fade" },
      label: canOpenFolders ? "Open folder" : "Add photos",
      run: () => void select(),
    },
    ...(isDriveConnected
      ? [
          {
            ...{ id: "drive", group: "Fade", label: "Open from drive" },
            run: () => setModal("drive"),
          },
        ]
      : []),
    {
      ...{ id: "settings", group: "Fade", label: "Settings" },
      run: () => void navigate({ to: "/settings", search: { workspace } }),
    },
  ];
}
