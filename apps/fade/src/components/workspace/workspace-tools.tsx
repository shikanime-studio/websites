import type { RenderPlugin } from "@shikanime-studio/images";
import type { ReactNode } from "react";
import type { MessageKey } from "../../i18n/messages";
import type { FileItem } from "../../lib/photos/fs";
import type { EditGroup, Workspace } from "../../lib/workspace/workspaces";
import { hasSteps, modulesOf } from "../../lib/workspace/workspaces";
import { CropSection } from "../crop/CropSection";
import { DriveSection } from "../drive/DriveSection";
import { CopySection } from "../edits/CopySection";
import { ModuleSection } from "../edits/ModuleSection";
import { PresetsSection } from "../edits/PresetsSection";
import { StepSection } from "../edits/StepSection";
import { ExportSection } from "../export/ExportSection";
import {
  CameraSection,
  GeneralSection,
  GroupedFilesSection,
} from "../photos/InfoSections";
import { ProjectSection } from "../projects/ProjectSection";
import { RetouchSection } from "../retouch/RetouchSection";
import { ScopesPanel } from "../scopes/ScopesPanel";

/** A tool that stands on its own, wherever it is put. */
export interface Tool {
  readonly id: string;
  /** Its words, or the module that it is for. */
  readonly label: MessageKey | RenderPlugin;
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
      ...{ id: plugin.id, label: plugin, isForLayer: true },
      render: () => <ModuleSection plugin={plugin} />,
    }));

const step: Tool = {
  id: "step",
  label: "step",
  render: () => <StepSection />,
};

const ToolsOf: Readonly<Record<Workspace, readonly Tool[]>> = {
  library: [
    {
      id: "info",
      label: "info",
      render: (fileItem) => <GeneralSection fileItem={fileItem} />,
    },
    {
      id: "camera",
      label: "info.camera",
      render: (fileItem) => <CameraSection fileItem={fileItem} />,
    },
    { id: "project", label: "project", render: () => <ProjectSection /> },
    { id: "copy", label: "copy", render: () => <CopySection /> },
    {
      id: "drive",
      label: "drive",
      isForDrive: true,
      render: () => <DriveSection />,
    },
    {
      id: "files",
      label: "info.files",
      isFor: ({ sidecars }) => sidecars.length > 0,
      render: (fileItem) => <GroupedFilesSection fileItem={fileItem} />,
    },
  ],
  frame: [
    { id: "crop", label: "crop", render: () => <CropSection /> },
    ...modules("frame").map((tool) => ({ ...tool, isForLayer: false })),
    { id: "heal", label: "retouch.heal", render: () => <RetouchSection /> },
  ],
  color: [
    step,
    ...modules("color"),
    {
      id: "presets",
      label: "presets",
      isForLayer: true,
      render: () => <PresetsSection />,
    },
    {
      id: "scopes",
      label: "panel.scopes",
      isForPhone: true,
      render: () => <ScopesPanel className="h-72" />,
    },
  ],
  effects: [step, ...modules("effects")],
  export: [{ id: "export", label: "export", render: () => <ExportSection /> }],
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
