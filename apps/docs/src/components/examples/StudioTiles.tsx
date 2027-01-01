import type { PanelSpot } from "@shikanime-studio/design/tiles/panels";
import { TroubleText } from "@shikanime-studio/design";
import { StudioTiles } from "@shikanime-studio/design/tiles";
import { complete, previewPart } from "@shikanime-studio/design/tiles/grid";
import { changeGrid } from "@shikanime-studio/design/tiles/grid-changes";
import { useState } from "react";

const spot = (id: string, more: Partial<PanelSpot> = {}): PanelSpot => ({
  ...{ id, side: "right", order: 0, stretch: 0, width: 200, height: 140 },
  ...more,
});
const spots = [
  spot("preview"),
  spot("pages", { side: "left" }),
  spot("size"),
  spot("color", { order: 1, stretch: 1 }),
  spot("notes", { tabOf: "color" }),
];
const names = new Map([
  ["preview", "Poster"],
  ["pages", "Pages"],
  ["size", "Size"],
  ["color", "Color"],
  ["notes", "Notes"],
]);
const dot = (
  <svg aria-hidden="true" fill="currentColor" viewBox="0 0 16 16">
    <circle cx="8" cy="8" r="4" />
  </svg>
);

const tooSmall = {
  said: "The poster is too small to print.",
  notice: <TroubleText what="The poster is too small to print." />,
};

export default function Example() {
  const [grid, setGrid] = useState(() => complete(previewPart, spots));
  return (
    <div style={{ display: "flex", height: 360 }}>
      <StudioTiles
        grid={grid}
        onChange={(change) => {
          setGrid((now) => changeGrid(now, change, spots));
        }}
        panels={spots.map((one) => ({
          ...one,
          name: names.get(one.id) ?? one.id,
          icon: dot,
          trouble: one.id === "size" ? tooSmall : undefined,
        }))}
        renderPanel={(id) => <p style={{ padding: 12 }}>{names.get(id)}</p>}
      />
    </div>
  );
}
