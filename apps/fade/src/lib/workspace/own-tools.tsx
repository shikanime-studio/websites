import type { RenderPlugin } from "@shikanime-studio/images";
import type { ScopeId } from "../scopes/scopes";
import type { Tool } from "./tools";
import { crop } from "@shikanime-studio/images";
import { CropSection } from "../../components/crop/CropSection";
import { CopySection } from "../../components/edits/CopySection";
import { JoinedSection } from "../../components/edits/JoinedSection";
import { ModuleSection } from "../../components/edits/ModuleSection";
import { PresetsSection } from "../../components/edits/PresetsSection";
import { StepSection } from "../../components/edits/StepSection";
import { OwnEffectsSection } from "../../components/effects/OwnEffectsSection";
import { ExportSection } from "../../components/export/ExportSection";
import { CameraSection } from "../../components/photos/CameraSection";
import { GeneralSection } from "../../components/photos/GeneralSection";
import { GroupedFilesSection } from "../../components/photos/GroupedFilesSection";
import { ProjectSection } from "../../components/projects/ProjectSection";
import { ReshapeSection } from "../../components/reshape/ReshapeSection";
import { RetouchSection } from "../../components/retouch/RetouchSection";
import { ScopeSection } from "../../components/scopes/ScopeSection";
import { MatchSection } from "../../components/shoot/MatchSection";
import { ScopeIds } from "../scopes/scopes";
import { placedModules } from "./module-tools";
import { StepToolId } from "./tools";

/** What sets one module, or some that change the same thing. */
const moduleTool = ({
  tool,
  ...placed
}: ReturnType<typeof placedModules>[number]): Tool => {
  if (tool._tag === "joined") {
    const { joined, parts } = tool;
    return {
      ...{ ...placed, label: joined.label, isForLayer: true },
      render: () => <JoinedSection tool={joined} parts={parts} />,
    };
  }
  const { module } = tool;
  return {
    ...{ ...placed, label: module },
    // The lens is that of the whole photo, whatever is chosen.
    isForLayer: module.kind !== "lens",
    render: () => <ModuleSection plugin={module} />,
  };
};

/** The settings of the rendering modules. */
export const moduleTools = (
  modules: readonly RenderPlugin[],
): readonly Tool[] => placedModules(modules).map(moduleTool);

/** One of the scopes. A wide window has a panel for each instead. */
const scopeTool = (id: ScopeId, index: number): Tool => ({
  ...{ id, label: `scope.${id}`, workspaces: ["color"] },
  ...{ order: 70 + index, isForPhone: true },
  render: () => <ScopeSection id={id} />,
});

/** The tools that Fade comes with, each a plugin that adds one. */
export const ownTools: readonly Tool[] = [
  {
    ...{ id: "info", label: "info", workspaces: ["library"], order: 10 },
    render: (fileItem) => <GeneralSection fileItem={fileItem} />,
  },
  {
    ...{ id: "camera", label: "info.camera", workspaces: ["library"] },
    order: 20,
    render: (fileItem) => <CameraSection fileItem={fileItem} />,
  },
  {
    ...{ id: "project", label: "project", workspaces: ["library"], order: 30 },
    render: () => <ProjectSection />,
  },
  {
    ...{ id: "match", label: "match", workspaces: ["library"], order: 36 },
    render: () => <MatchSection />,
  },
  {
    ...{ id: "copy", label: "copy.title", workspaces: ["library"], order: 40 },
    render: () => <CopySection />,
  },
  {
    ...{ id: "files", label: "info.files", workspaces: ["library"], order: 60 },
    isFor: ({ sidecars }) => sidecars.length > 0,
    render: (fileItem) => <GroupedFilesSection fileItem={fileItem} />,
  },
  {
    ...{ id: "crop", label: "crop", workspaces: ["frame"], order: 10 },
    module: crop.id,
    render: () => <CropSection />,
  },
  {
    ...{
      id: "heal",
      label: "retouch.heal",
      workspaces: ["retouch"],
      order: 10,
    },
    render: () => <RetouchSection />,
  },
  {
    ...{ id: "reshape", label: "reshape", workspaces: ["retouch"], order: 20 },
    render: () => <ReshapeSection />,
  },
  {
    ...{ id: StepToolId, label: "step", order: 0 },
    workspaces: ["color", "people", "effects"],
    render: () => <StepSection />,
  },
  {
    ...{ id: "presets", label: "presets", workspaces: ["color"], order: 60 },
    isForMask: true,
    render: () => <PresetsSection />,
  },
  ...ScopeIds.map(scopeTool),
  {
    ...{ id: "ownEffects", label: "effects.own", workspaces: ["effects"] },
    order: 60,
    render: () => <OwnEffectsSection />,
  },
  {
    ...{ id: "export", label: "export", workspaces: ["export"], order: 10 },
    render: () => <ExportSection />,
  },
];
