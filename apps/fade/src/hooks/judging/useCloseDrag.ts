import type { PointerEvent } from "react";
import { useAtom } from "@effect/atom-react";
import { useRef } from "react";
import { closeSpotAtom, draggedTo } from "../../lib/judging/close-atoms";

/** In pixels. Less is a press that was not held still. */
const Slip = 8;
/** In pixels, from where on a finger wants another photo. */
const Sweep = 48;

interface Down {
  readonly startX: number;
  readonly startY: number;
  x: number;
  y: number;
  hasMoved: boolean;
}

/**
 * Up close, a drag moves all photos on screen. On whole ones it sweeps to
 * another photo, where there is one to go to.
 */
export function useCloseDrag(onSweep?: (to: "next" | "previous") => void) {
  const [spot, setSpot] = useAtom(closeSpotAtom);
  const downRef = useRef<Down | null>(null);
  return {
    /** Whether what was a drag now ends as a press. */
    wasDragged: () => downRef.current?.hasMoved ?? false,
    handlers: {
      onPointerDown: ({ clientX: x, clientY: y }: PointerEvent) => {
        downRef.current = { startX: x, startY: y, x, y, hasMoved: false };
      },
      onPointerMove: (event: PointerEvent) => {
        const down = downRef.current;
        if (!down || event.buttons === 0) return;
        const { clientX, clientY, currentTarget } = event;
        const far = Math.hypot(clientX - down.startX, clientY - down.startY);
        if (!down.hasMoved && far < Slip) return;
        down.hasMoved = true;
        if (spot) {
          const moved = { x: clientX - down.x, y: clientY - down.y };
          setSpot(
            draggedTo(spot, moved, currentTarget.getBoundingClientRect()),
          );
        }
        down.x = clientX;
        down.y = clientY;
      },
      onPointerUp: ({ clientX }: PointerEvent) => {
        const down = downRef.current;
        if (!down?.hasMoved || spot || !onSweep) return;
        const swept = clientX - down.startX;
        if (Math.abs(swept) >= Sweep) onSweep(swept < 0 ? "next" : "previous");
      },
    },
  };
}
