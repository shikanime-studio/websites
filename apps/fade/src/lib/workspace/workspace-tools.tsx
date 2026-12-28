import type { RenderPlugin } from "@shikanime-studio/images";
import type { ReactNode } from "react";
import type { MessageKey } from "../../i18n/messages";
import type { FileItem } from "../photos/fs";
import type { EditGroup, Workspace } from "./workspaces";
import { crop } from "@shikanime-studio/images";
import { CropSection } from "../../components/crop/CropSection";
import { DriveSection } from "../../components/drive/DriveSection";
import { CopySection } from "../../components/edits/CopySection";
import { ModuleSection } from "../../components/edits/ModuleSection";
import { PresetsSection } from "../../components/edits/PresetsSection";
import { StepSection } from "../../components/edits/StepSection";
import { OwnEffectsSection } from "../../components/effects/OwnEffectsSection";
import { ExportSection } from "../../components/export/ExportSection";
import {
  CameraSection,
  GeneralSection,
  GroupedFilesSection,
} from "../../components/photos/InfoSections";
import { ProjectSection } from "../../components/projects/ProjectSection";
import { RetouchSection } from "../../components/retouch/RetouchSection";
import { ScopesPanel } from "../../components/scopes/ScopesPanel";
import { hasSteps, modulesOf } from "./workspaces";

/** A tool that stands on its own, wherever it is put. */
export interface Tool {
  readonly id: string;
  /** Its words, or the module that it is for. */
  readonly label: MessageKey | RenderPlugin;
  /** Whether it is for an overlay, and has nothing to change in a split. */
  readonly isForLayer?: boolean;
  /** Whether a wide window has a panel for it, and no need of it here. */
  readonly isForPhone?: boolean;
  /** The plugin that it is no use without. */
  readonly plugin?: string;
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
  /** The plugins that are switched on. */
  readonly plugins: readonly RenderPlugin[];
}

/** Those of a workspace that are switched on. A crop has a tool of its own. */
const moduleTools = (
  workspace: Workspace,
  plugins: readonly RenderPlugin[],
): readonly Tool[] =>
  modulesOf(workspace, plugins)
    .filter(({ kind }) => kind !== "frame")
    .map((plugin) => ({
      ...{ id: plugin.id, label: plugin },
      // The lens is that of the whole photo, whatever is chosen.
      isForLayer: plugin.kind !== "lens",
      render: () => <ModuleSection plugin={plugin} />,
    }));

const step: Tool = {
  id: "step",
  label: "step",
  render: () => <StepSection />,
};

/** The tools of Fade itself, and where those of the modules go. */
const ToolsOf: Readonly<Record<Workspace, ReadonlyArray<Tool | "modules">>> = {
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
    {
      ...{ id: "crop", label: "crop", plugin: crop.id },
      render: () => <CropSection />,
    },
    "modules",
    { id: "heal", label: "retouch.heal", render: () => <RetouchSection /> },
  ],
  color: [
    step,
    "modules",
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
  effects: [
    step,
    "modules",
    {
      id: "ownEffects",
      label: "effects.own",
      render: () => <OwnEffectsSection />,
    },
  ],
  export: [{ id: "export", label: "export", render: () => <ExportSection /> }],
};

/** Every tool of a workspace, with those of the plugins that are on. */
export function allToolsOf(
  workspace: Workspace,
  plugins: readonly RenderPlugin[],
): readonly Tool[] {
  const isOn = (plugin: string) => plugins.some(({ id }) => id === plugin);
  return ToolsOf[workspace]
    .flatMap((tool) =>
      tool === "modules" ? moduleTools(workspace, plugins) : [tool],
    )
    .filter(({ plugin }) => plugin === undefined || isOn(plugin));
}

/** The tools of a workspace that have something to show or change now. */
export const toolsOf = (
  workspace: Workspace,
  fileItem: FileItem,
  { hasLayer, hasDrive, isPhone, plugins }: AtHand,
): readonly Tool[] =>
  allToolsOf(workspace, plugins).filter(
    ({ isForLayer, isForDrive, isForPhone, isFor }) =>
      (hasLayer || !isForLayer) &&
      (hasDrive || !isForDrive) &&
      (isPhone || !isForPhone) &&
      (isFor?.(fileItem) ?? true),
  );

/** What Edit shows over its groups. In them it would be there twice. */
export const stepTool = step;

/** What a group of Edit has to change now. */
export const toolsInGroup = (
  group: EditGroup,
  fileItem: FileItem,
  atHand: AtHand,
): readonly Tool[] =>
  toolsOf(group, fileItem, atHand).filter((tool) => tool !== step);

/**
 * What a phone shows: the last tool that was taken, or else the first one that
 * changes something. Only the steps are left when all others are off.
 */
export function phoneToolOf(
  workspace: Workspace,
  plugins: readonly RenderPlugin[],
  taken: string | undefined,
): Tool {
  const tools = allToolsOf(workspace, plugins);
  return (
    tools.find(({ id }) => id === taken) ??
    tools[hasSteps(workspace) ? 1 : 0] ??
    step
  );
}
