import type { ReactNode } from "react";
import type { FileItem } from "../lib/fs";
import type { EditGroup, Workspace } from "../lib/workspaces";
import { hasSteps, modulesOf } from "../lib/workspaces";
import { CopySection } from "./CopySection";
import { CropSection } from "./CropSection";
import { DriveSection } from "./DriveSection";
import { ExportSection } from "./ExportSection";
import {
  CameraSection,
  GeneralSection,
  GroupedFilesSection,
} from "./InfoSections";
import { ModuleSection } from "./ModuleSection";
import { PresetsSection } from "./PresetsSection";
import { ProjectSection } from "./ProjectSection";
import { RetouchSection } from "./RetouchSection";
import { ScopesPanel } from "./ScopesPanel";
import { StepSection } from "./StepSection";

/** A tool that stands on its own, wherever it is put. */
export interface Tool {
  readonly id: string;
  readonly label: string;
  /** Whether it is for an overlay, and has nothing to change in a split. */
  readonly isForLayer?: boolean;
  /** Whether a wide window has a panel for it, and no need of it here. */
  readonly isForPhone?: boolean;
  /** Whether it is only for who connected a drive. */
  readonly isForDrive?: boolean;
  /** Whether it has something to say of this file. Without it, always. */
  readonly isFor?: (fileItem: FileItem) => boolean;
  readonly render: (fileItem: FileItem) => ReactNode;
}

/** What there is to work with now. */
export interface AtHand {
  readonly hasLayer: boolean;
  readonly hasDrive: boolean;
  readonly isPhone: boolean;
}

const modules = (workspace: Workspace): readonly Tool[] =>
  modulesOf(workspace)
    .filter(({ kind }) => kind !== "frame")
    .map((plugin) => ({
      ...{ id: plugin.id, label: plugin.label, isForLayer: true },
      render: () => <ModuleSection plugin={plugin} />,
    }));

const step: Tool = {
  id: "step",
  label: "Step",
  render: () => <StepSection />,
};

const ToolsOf: Readonly<Record<Workspace, readonly Tool[]>> = {
  library: [
    {
      id: "info",
      label: "Info",
      render: (fileItem) => <GeneralSection fileItem={fileItem} />,
    },
    {
      id: "camera",
      label: "Camera",
      render: (fileItem) => <CameraSection fileItem={fileItem} />,
    },
    { id: "project", label: "Project", render: () => <ProjectSection /> },
    { id: "copy", label: "Copy edits", render: () => <CopySection /> },
    {
      id: "drive",
      label: "Drive",
      isForDrive: true,
      render: () => <DriveSection />,
    },
    {
      id: "files",
      label: "Files",
      isFor: ({ sidecars }) => sidecars.length > 0,
      render: (fileItem) => <GroupedFilesSection fileItem={fileItem} />,
    },
  ],
  frame: [
    { id: "crop", label: "Crop", render: () => <CropSection /> },
    ...modules("frame").map((tool) => ({ ...tool, isForLayer: false })),
    { id: "heal", label: "Heal", render: () => <RetouchSection /> },
  ],
  color: [
    step,
    ...modules("color"),
    {
      id: "presets",
      label: "Presets",
      isForLayer: true,
      render: () => <PresetsSection />,
    },
    {
      id: "scopes",
      label: "Scopes",
      isForPhone: true,
      render: () => <ScopesPanel className="h-72" />,
    },
  ],
  effects: [step, ...modules("effects")],
  export: [{ id: "export", label: "Export", render: () => <ExportSection /> }],
};

/** The tools of a workspace that have something to show or change now. */
export const toolsOf = (
  workspace: Workspace,
  fileItem: FileItem,
  { hasLayer, hasDrive, isPhone }: AtHand,
): readonly Tool[] =>
  ToolsOf[workspace].filter(
    ({ isForLayer, isForDrive, isForPhone, isFor }) =>
      (hasLayer || !isForLayer) &&
      (hasDrive || !isForDrive) &&
      (isPhone || !isForPhone) &&
      (isFor?.(fileItem) ?? true),
  );

/** Every tool there is, for the search. */
export const allToolsOf = (workspace: Workspace): readonly Tool[] =>
  ToolsOf[workspace];

/** What Edit shows over its groups. In them it would be there twice. */
export const stepTool = step;

/** What a group of Edit has to change now. */
export const toolsInGroup = (
  group: EditGroup,
  fileItem: FileItem,
  atHand: AtHand,
): readonly Tool[] =>
  toolsOf(group, fileItem, atHand).filter((tool) => tool !== step);

/** What a phone shows first: a tool of the workspace, and not where it goes. */
export const firstToolOf = (workspace: Workspace): Tool =>
  ToolsOf[workspace][hasSteps(workspace) ? 1 : 0]!;
