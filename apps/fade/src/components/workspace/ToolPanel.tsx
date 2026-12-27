import type { ReactNode } from "react";
import type { FileItem } from "../../lib/photos/fs";
import type { EditGroup, Place } from "../../lib/workspace/workspaces";
import type { AtHand, Tool } from "./workspace-tools";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import { Suspense, useRef } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useEditGroups } from "../../hooks/workspace/useEditGroups";
import { useSought } from "../../hooks/workspace/useSought";
import { useWords } from "../../i18n/messages";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { hasLayerAtom, isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { pluginsAtom } from "../../lib/plugins/plugin-atoms";
import { soughtGroup } from "../../lib/workspace/sought-atoms";
import { EditGroups } from "../../lib/workspace/workspaces";
import { WorkspaceIcons } from "../icons";
import { OffNotice } from "./OffNotice";
import { stepTool, toolsInGroup, toolsOf } from "./workspace-tools";

/** Every tool of the place, one under the other. */
export function ToolPanel({ place }: { place: Place }) {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center py-10">
          <Spinner size="md" shade="subtle" />
        </div>
      }
    >
      <PlaceTools place={place} />
    </Suspense>
  );
}

function PlaceTools({ place }: { place: Place }) {
  const t = useWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const hasLayer = useAtomValue(hasLayerAtom);
  const hasDrive = useAtomValue(isDriveConnectedAtom);
  const plugins = useAtomValue(pluginsAtom);
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;

  const atHand = { hasLayer, hasDrive, isPhone: false, plugins };
  return (
    <div
      role="group"
      aria-label={t("workspace.tools", { workspace: t(`place.${place}`) })}
      aria-busy={isLoading}
    >
      {place === "library" ? (
        <div className="px-4">
          <Tools
            fileItem={selectedFile}
            tools={toolsOf(place, selectedFile, atHand)}
          />
        </div>
      ) : (
        <>
          <OffNotice className="px-4 pt-4" />
          <div className="px-4">
            <Tools fileItem={selectedFile} tools={[stepTool]} />
          </div>
          {EditGroups.map((group) => (
            <ToolGroup
              key={group}
              atHand={atHand}
              fileItem={selectedFile}
              group={group}
            />
          ))}
        </>
      )}
    </div>
  );
}

/** The tools of one kind of work, which fold away together. */
function ToolGroup({
  group,
  fileItem,
  atHand,
}: {
  group: EditGroup;
  fileItem: FileItem;
  atHand: AtHand;
}) {
  const t = useWords();
  const { isOpen, setOpen } = useEditGroups();
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, soughtGroup(group));
  const tools = toolsInGroup(group, fileItem, atHand);
  if (tools.length === 0) return null;
  const Icon = WorkspaceIcons[group];

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t(`workspace.${group}`)}
      className="border-border-strong border-t px-4"
    >
      <Collapsible
        isOpen={isOpen(group)}
        onOpenChange={(value) => setOpen(group, value)}
        trigger={
          <div className="flex items-center gap-2 py-1.5">
            <Icon aria-hidden className="h-4.5 w-4.5" />
            <span className="studio-label font-bold">
              {t(`workspace.${group}`)}
            </span>
          </div>
        }
      >
        {isOpen(group) && <Tools fileItem={fileItem} tools={tools} />}
      </Collapsible>
    </div>
  );
}

function Tools({
  tools,
  fileItem,
}: {
  tools: readonly Tool[];
  fileItem: FileItem;
}) {
  return (
    <div className="py-4">
      {tools.map(({ id, render }) => (
        <ToolItem key={id} id={id}>
          {render(fileItem)}
        </ToolItem>
      ))}
    </div>
  );
}

/** One tool, which the search can lead to. */
function ToolItem({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, id);
  return (
    <div ref={ref} className="group/tool">
      {children}
    </div>
  );
}
