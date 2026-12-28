import type { ReactNode } from "react";
import type { FileItem } from "../../lib/photos/fs";
import type { AtHand, Tool } from "../../lib/workspace/tools";
import type { EditGroup, Place } from "../../lib/workspace/workspaces";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { PanelRight } from "lucide-react";
import { Suspense, useRef } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useEditGroups } from "../../hooks/workspace/useEditGroups";
import { byFold, usePanelDrag } from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useSought } from "../../hooks/workspace/useSought";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { hasLayerAtom, isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { WorkspaceIcons } from "../../lib/icons";
import { spaceOf } from "../../lib/workspace/grid";
import { soughtGroup } from "../../lib/workspace/sought-atoms";
import { StepToolId, toolsInGroup, toolsOf } from "../../lib/workspace/tools";
import { EditGroups } from "../../lib/workspace/workspaces";
import { OffNotice } from "./OffNotice";

/** Every tool of the place, without the groups that were pulled out. */
export function ToolPanel({ place }: { place: Place }) {
  return (
    <Suspense fallback={<StudioLoading />}>
      <PlaceTools place={place} />
    </Suspense>
  );
}

/** One group of tools, in a panel of its own. */
export function GroupPanel({ group }: { group: EditGroup }) {
  return (
    <Suspense fallback={<StudioLoading />}>
      <GroupTools group={group} />
    </Suspense>
  );
}

function useAtHand(): AtHand {
  const hasLayer = useAtomValue(hasLayerAtom);
  const hasDrive = useAtomValue(isDriveConnectedAtom);
  return { hasLayer, hasDrive, isPhone: false };
}

function GroupTools({ group }: { group: EditGroup }) {
  const t = useWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const atHand = useAtHand();
  const all = useTools();
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, soughtGroup(group));
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;

  const tools = toolsInGroup(group, all, selectedFile, atHand);
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t(`workspace.${group}`)}
      aria-busy={isLoading}
      className="px-4"
    >
      {tools.length === 0 ? (
        <EmptyState title={t("panel.nothing")} isCompact />
      ) : (
        <Tools fileItem={selectedFile} tools={tools} />
      )}
    </div>
  );
}

function PlaceTools({ place }: { place: Place }) {
  const t = useWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const atHand = useAtHand();
  const all = useTools();
  const { grid } = usePanels();
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;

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
            tools={toolsOf(place, all, selectedFile, atHand)}
          />
        </div>
      ) : (
        <>
          <OffNotice className="px-4 pt-4" />
          <div className="px-4">
            <Tools
              fileItem={selectedFile}
              tools={all.filter(({ id }) => id === StepToolId)}
            />
          </div>
          {EditGroups.filter((group) => !spaceOf(grid, group)).map((group) => (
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
  const { place, panel, change } = usePanels();
  const host = panel(group)?.within;
  const { isHeld, handlers } = usePanelDrag(group, byFold);
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, soughtGroup(group));
  const tools = toolsInGroup(group, useTools(), fileItem, atHand);
  if (tools.length === 0) return null;
  const Icon = WorkspaceIcons[group];
  const pullOut = t("panel.pullOut", { panel: t(`workspace.${group}`) });

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t(`workspace.${group}`)}
      className={`border-border-strong relative border-t px-4 ${
        isHeld ? "opacity-50" : ""
      }`}
      {...handlers}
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
      {host !== undefined && (
        <div className="absolute top-0.5 right-10">
          <IconButton
            icon={<PanelRight className="h-3.5 w-3.5" />}
            label={pullOut}
            tooltip={pullOut}
            onClick={() =>
              change({
                ...{ _tag: "move", place, id: group },
                spot: { _tag: "beside", panel: host, side: "bottom" },
              })
            }
            size="sm"
            variant="ghost"
          />
        </div>
      )}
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
