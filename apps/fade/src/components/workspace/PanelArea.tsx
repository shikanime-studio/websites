import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Dock, Panel } from "../../lib/workspace/panels";
import type { Place } from "../../lib/workspace/workspaces";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import { useAtomValue } from "@effect/atom-react";
import { Fragment } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { heldPanelAtom } from "../../lib/workspace/panel-atoms";
import { fillOf, isPanelOf } from "../../lib/workspace/panels";
import { StepGraph } from "../edits/StepGraph";
import { VersionList } from "../edits/VersionList";
import { PanelIcons, PlaceIcons } from "../icons";
import { Filmstrip } from "../photos/Filmstrip";
import { PhotoGrid } from "../photos/PhotoGrid";
import { ScopesPanel } from "../scopes/ScopesPanel";
import { AreaAttribute, PanelFrame } from "./PanelFrame";
import { ToolPanel } from "./ToolPanel";

/** With their titles, in pixels, until they are resized. */
const Heights: Readonly<Record<Panel, number>> = {
  versions: 240,
  steps: 148,
  scopes: 300,
  photos: 112,
  tools: 320,
};
const MostHeights: Partial<Readonly<Record<Panel, number>>> = {
  // Thumbnails are not made to be larger.
  photos: 260,
  scopes: 900,
};
const Widths = { left: 240, right: 280 } as const;

/** Dragged to less than this, a panel hides. */
const HidesBelow = 48;

/**
 * The photo, and the panels around it. An edge that is dragged resizes them, or
 * hides them when it is dragged all the way, and stays there to bring them back.
 */
export function PanelArea({
  place,
  children,
}: {
  place: Place;
  children: ReactNode;
}) {
  return (
    <div
      {...{ [AreaAttribute]: "" }}
      className="relative flex min-h-0 flex-1 overflow-hidden"
    >
      <SideDock dock="left" place={place} />
      <div className="flex min-w-0 flex-1 flex-col">
        {children}
        <Stack dock="bottom" place={place} />
      </div>
      <SideDock dock="right" place={place} />
      <DropMark />
    </div>
  );
}

const titleOf = (panel: Panel, place: Place) =>
  panel === "tools"
    ? (`place.${place}` as const)
    : (`panel.${panel}` as const);

const iconOf = (panel: Panel, place: Place): LucideIcon =>
  panel === "tools" ? PlaceIcons[place] : PanelIcons[panel];

/** The panels of a dock that have something to show here. */
function usePanelsIn(dock: Dock, place: Place) {
  const { arrangement, shown, show } = usePanels();
  const { selectedFile } = useGallery();
  const isPhoto = selectedFile?.mimeType?.startsWith("image/") ?? false;
  const panels = arrangement[dock].filter(
    (panel) =>
      isPanelOf(place, panel) &&
      (panel !== "scopes" || isPhoto),
  );
  return { panels, visible: panels.filter((panel) => shown[panel]), show };
}

interface DockProps<D extends Dock = Dock> {
  dock: D;
  place: Place;
}

function SideDock({ dock, place }: DockProps<"left" | "right">) {
  const t = useWords();
  const { panels, visible, show } = usePanelsIn(dock, place);
  const isHidden = visible.length === 0;
  const { size, props } = useResizable({
    autoSaveId: `fade-${dock}`,
    defaultSize: Widths[dock],
    minSizePx: 200,
    maxSizePx: 560,
    collapsible: true,
    collapsedSize: HidesBelow * 2,
    isCollapsed: isHidden,
    onCollapseChange: (isCollapsed) => show(panels, !isCollapsed),
  });
  if (panels.length === 0) return null;

  const edge = (
    <ResizeHandle
      hasDivider
      isAlwaysVisible={isHidden}
      isReversed={dock === "right"}
      label={t(`panel.width.${dock}`)}
      resizable={props}
    />
  );
  return (
    <>
      {dock === "right" && edge}
      <div
        className="flex max-w-[40vw] shrink-0 flex-col overflow-hidden"
        style={{ width: size }}
      >
        {!isHidden && <Stack dock={dock} place={place} />}
      </div>
      {dock === "left" && edge}
    </>
  );
}

/** The panels of a dock. At a side, one of them takes the height that is left. */
function Stack({ dock, place }: DockProps) {
  const t = useWords();
  const { panels, visible, show } = usePanelsIn(dock, place);
  const fill = dock === "bottom" ? undefined : fillOf(visible);
  const middle = fill ? panels.indexOf(fill) : -1;

  return (
    <div
      data-dock={dock}
      className={dock === "bottom" ? "max-h-3/5 shrink-0 overflow-y-auto" : "flex min-h-0 flex-1 flex-col"}
    >
      {panels.map((panel, index) => (
        <Fragment key={panel}>
          {panel === fill ? (
            <PanelFrame panel={panel} title={t(titleOf(panel, place))}
              icon={iconOf(panel, place)}>
              <Contents dock={dock} panel={panel} place={place} />
            </PanelFrame>
          ) : (
            <SizedPanel
              dock={dock}
              isBeforeFill={index < middle}
              isHidden={!visible.includes(panel)}
              panel={panel}
              place={place}
              onHide={(isHidden) => show([panel], !isHidden)}
            />
          )}
        </Fragment>
      ))}
    </div>
  );
}

interface SizedPanelProps extends DockProps {
  panel: Panel;
  isHidden: boolean;
  /** Its edge is on the side of the panel that gives it its height. */
  isBeforeFill: boolean;
  onHide: (isHidden: boolean) => void;
}

function SizedPanel({
  dock,
  panel,
  place,
  isHidden,
  isBeforeFill,
  onHide,
}: SizedPanelProps) {
  const t = useWords();
  const title = t(titleOf(panel, place));
  const { size, props } = useResizable({
    autoSaveId: `fade-${panel}`,
    defaultSize: Heights[panel],
    minSizePx: 80,
    maxSizePx: MostHeights[panel] ?? 480,
    collapsible: true,
    collapsedSize: HidesBelow,
    isCollapsed: isHidden,
    onCollapseChange: onHide,
  });
  const edge = (
    <ResizeHandle
      direction="vertical"
      hasDivider
      isAlwaysVisible={isHidden}
      isReversed={!isBeforeFill}
      label={t("panel.height", { panel: title })}
      // Clear of the title below it, which is dragged too.
      pillPlacement="start"
      resizable={props}
    />
  );
  return (
    <>
      {!isBeforeFill && edge}
      {!isHidden && (
        <PanelFrame
          height={size}
          icon={iconOf(panel, place)}
          panel={panel}
          title={title}
        >
          <Contents dock={dock} panel={panel} place={place} />
        </PanelFrame>
      )}
      {isBeforeFill && edge}
    </>
  );
}

function Contents({ dock, panel, place }: DockProps & { panel: Panel }) {
  switch (panel) {
    case "versions":
      return (
        <div className="p-4">
          <VersionList />
        </div>
      );
    case "steps":
      return <StepGraph dock={dock} />;
    case "scopes":
      return <ScopesPanel className="h-full" />;
    case "photos":
      return dock === "bottom" ? <Filmstrip /> : <PhotoGrid />;
    case "tools":
      return <ToolPanel place={place} />;
  }
}

const markClass: Readonly<Record<Dock, string>> = {
  left: "inset-y-0 left-0 w-1/4",
  right: "inset-y-0 right-0 w-1/4",
  bottom: "inset-x-1/4 bottom-0 h-2/5",
};

/** Where a held panel goes when it is let go. */
function DropMark() {
  const to = useAtomValue(heldPanelAtom)?.to;
  if (!to) return null;
  return (
    <div
      className={`border-accent-bg bg-accent-bg/10 pointer-events-none absolute z-20 border-2 border-dashed ${markClass[to.dock]}`}
    />
  );
}
