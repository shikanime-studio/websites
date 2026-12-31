import type { RenderPlugin } from "@shikanime-studio/images";
import type { ScopeId } from "../scopes/scopes";
import type { Tool } from "./tools";
import { crop } from "@shikanime-studio/images";
import { CropSection } from "../../components/crop/CropSection";
import { DriveSection } from "../../components/drive/DriveSection";
import { CopySection } from "../../components/edits/CopySection";
import { ModuleSection } from "../../components/edits/ModuleSection";
import { PresetsSection } from "../../components/edits/PresetsSection";
import { StepSection } from "../../components/edits/StepSection";
import { OwnEffectsSection } from "../../components/effects/OwnEffectsSection";
import { ExportSection } from "../../components/export/ExportSection";
import { CameraSection } from "../../components/photos/CameraSection";
import { GeneralSection } from "../../components/photos/GeneralSection";
import { GroupedFilesSection } from "../../components/photos/GroupedFilesSection";
import { ProjectSection } from "../../components/projects/ProjectSection";
import { ReleasesSection } from "../../components/releases/ReleasesSection";
import { ReshapeSection } from "../../components/reshape/ReshapeSection";
import { RetouchSection } from "../../components/retouch/RetouchSection";
import { ScopePanel } from "../../components/scopes/ScopePanel";
import { MatchSection } from "../../components/shoot/MatchSection";
import { SortSection } from "../../components/shoot/SortSection";
import { WatermarkChoices } from "../../components/watermark/WatermarkChoices";
import { ScopeIds } from "../scopes/scopes";
import { WatermarkId } from "../watermark/watermark";
import { ModuleOrder, StepToolId } from "./tools";
import { workspaceOf } from "./workspaces";

/** The settings of a rendering module. A crop has a tool of its own. */
export const moduleTools = (
  modules: readonly RenderPlugin[],
): readonly Tool[] =>
  modules
    .filter(({ kind }) => kind !== "frame")
    .map((module) => ({
      ...{ id: module.id, label: module, order: ModuleOrder },
      workspaces: [workspaceOf(module)],
      // The lens is that of the whole photo, whatever is chosen.
      isForLayer: module.kind !== "lens",
      render: () => <ModuleSection plugin={module} />,
    }));

/** One of the scopes. A wide window has a panel for each instead. */
const scopeTool = (id: ScopeId, index: number): Tool => ({
  ...{ id, label: `scope.${id}`, workspaces: ["color"] },
  ...{ order: 70 + index, isForPhone: true },
  render: () => (
    <div className="h-64">
      <ScopePanel id={id} />
    </div>
  ),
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
    ...{ id: "releases", label: "releases", workspaces: ["library"] },
    order: 32,
    render: () => <ReleasesSection />,
  },
  {
    ...{ id: "sort", label: "sort", workspaces: ["library"], order: 34 },
    render: () => <SortSection />,
  },
  {
    ...{ id: "match", label: "match", workspaces: ["library"], order: 36 },
    render: () => <MatchSection />,
  },
  {
    ...{ id: "copy", label: "copy", workspaces: ["library"], order: 40 },
    render: () => <CopySection />,
  },
  {
    ...{ id: "drive", label: "drive", workspaces: ["library"], order: 50 },
    isForDrive: true,
    render: () => <DriveSection />,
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
    ...{ id: "heal", label: "retouch.heal", workspaces: ["frame"], order: 60 },
    render: () => <RetouchSection />,
  },
  {
    ...{ id: "reshape", label: "reshape", workspaces: ["frame"], order: 70 },
    render: () => <ReshapeSection />,
  },
  {
    ...{ id: StepToolId, label: "step", order: 0 },
    workspaces: ["color", "effects"],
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
  {
    ...{ id: WatermarkId, label: "watermark", workspaces: ["export"] },
    ...{ order: 20, module: WatermarkId },
    render: () => <WatermarkChoices />,
  },
];
