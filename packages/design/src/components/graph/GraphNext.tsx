import type { ReactNode } from "react";
import type { Place, Size } from "../../graph/graph-layout";
import type { OnWidth } from "../../graph/useWidths";
import { useRef } from "react";
import { NextPlace } from "../../graph/graph-layout";
import { useOwnWidth } from "../../graph/useWidths";

/** The place after the last step, as wide as what it says. */
export function GraphNext({
  at,
  least,
  onWidth,
  children,
}: {
  at: Place;
  least: Size;
  onWidth: OnWidth;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useOwnWidth(ref, NextPlace, onWidth);
  return (
    <div
      ref={ref}
      className="studio-graph__next"
      style={{
        ...{ left: at.x, top: at.y, height: at.height },
        minWidth: least.width,
      }}
    >
      {children}
    </div>
  );
}
