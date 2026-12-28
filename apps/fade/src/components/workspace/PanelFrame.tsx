import type { LucideIcon } from "lucide-react";
import type { PointerEvent, ReactNode } from "react";
import type { Panel } from "../../lib/workspace/panel-atoms";
import { useAtom } from "@effect/atom-react";
import { useRef } from "react";
import { useKeydown } from "../../hooks/useKeydown";
import { usePanels } from "../../hooks/workspace/usePanels";
import { heldPanelAtom } from "../../lib/workspace/panel-atoms";
import { dockAt, panelBelow } from "../../lib/workspace/panels";

/** Less than this is a click with an unsteady hand. */
const DragDistance = 6;

/** Marks what a held panel is put among, to find where that is. */
export const AreaAttribute = "data-panel-area";

/** Where a panel goes that is let go here. */
function targetOf(panel: Panel, event: PointerEvent<HTMLElement>) {
  const area = event.currentTarget.closest(`[${AreaAttribute}]`);
  if (!area) return null;
  const { clientX: x, clientY: y } = event;
  const dock = dockAt(panel, { x, y }, area.getBoundingClientRect());
  if (!dock) return null;
  const frames = area.querySelectorAll<HTMLElement>(
    `[data-dock="${dock}"] [data-panel]`,
  );
  const boxes = [...frames].flatMap((frame) => {
    const { top, height } = frame.getBoundingClientRect();
      const { panel: id } = frame.dataset;
      return id ? [{ id, top, height }] : [];
  });
  return { dock, before: panelBelow(y, boxes) };
}

interface PanelFrameProps {
  panel: Panel;
  title: string;
  icon: LucideIcon;
  height?: number | undefined;
  children: ReactNode;
}

/** A panel under its title, which moves the panel when it is dragged. */
export function PanelFrame({
  panel,
  title,
  icon: Icon,
  height,
  children,
}: PanelFrameProps) {
  const { move } = usePanels();
  const [held, hold] = useAtom(heldPanelAtom);
  const isHeld = held?.panel.id === panel.id;
  const startRef = useRef<{ readonly x: number; readonly y: number } | null>(
    null,
  );

  useKeydown(({ key }) => {
    if (!isHeld || key !== "Escape") return;
    startRef.current = null;
    hold(null);
  });

  const start = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    startRef.current = { x: event.clientX, y: event.clientY };
  };
  const drag = (event: PointerEvent<HTMLElement>) => {
    if (!startRef.current) return;
    const { x, y } = startRef.current;
    const distance = Math.hypot(event.clientX - x, event.clientY - y);
    if (!isHeld && distance < DragDistance) return;
    hold({ panel, to: targetOf(panel, event) });
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    startRef.current = null;
    if (isHeld && event.type === "pointerup" && held.to) {
      move(panel, held.to.dock, held.to.before);
    }
    hold(null);
  };

  return (
    <section
      aria-label={title}
      data-panel={panel.id}
      className={`bg-surface relative flex min-h-0 flex-col ${
        height === undefined ? "flex-1" : "shrink-0"
      } ${isHeld ? "opacity-50" : ""}`}
      style={{ height }}
    >
      {!isHeld && held?.to?.before === panel.id && (
        <div className="bg-accent-bg absolute inset-x-0 top-0 z-10 h-0.5" />
      )}
      <header
        className="border-border flex h-7 shrink-0 cursor-grab touch-none items-center border-b px-4 select-none active:cursor-grabbing"
        onPointerDown={start}
        onPointerMove={drag}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <h2 className="studio-label m-0 flex items-center gap-2">
          <Icon aria-hidden className="h-3.5 w-3.5" />
          {title}
        </h2>
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        {children}
      </div>
    </section>
  );
}
