import type { Graph, GraphMetrics } from "@shikanime-studio/design/graph";
import type { CSSProperties } from "react";
import { StudioGraph } from "@shikanime-studio/design/graph";
import { moveStep } from "@shikanime-studio/design/graph/places";
import { useState } from "react";

const metrics: GraphMetrics = {
  node: { width: 120, height: 40 },
  joint: { width: 80, height: 40 },
  next: { width: 80, height: 40 },
  gap: { x: 32, y: 8 },
};
const first: Graph = [
  { id: "Write" },
  {
    id: "Join",
    branches: [
      { id: "words", steps: [{ id: "Translate" }] },
      { id: "pictures", steps: [{ id: "Draw" }, { id: "Color" }] },
    ],
  },
  { id: "Print" },
];

const box: CSSProperties = {
  ...{ display: "grid", placeItems: "center", height: "100%" },
  ...{ boxSizing: "border-box", borderWidth: 1, borderStyle: "solid" },
};

export default function Example() {
  const [graph, setGraph] = useState(first);
  const [chosen, setChosen] = useState("Write");
  return (
    <div style={{ height: 200 }}>
      <StudioGraph
        title="Steps"
        label="How a book is made"
        graph={graph}
        start="Idea"
        chosen={chosen}
        metrics={metrics}
        onMove={(id, after) => setGraph(moveStep(graph, id, after))}
        onChoose={setChosen}
        renderNode={(id) => (
          <div
            style={{
              ...box,
              borderColor: `var(--color-${id === chosen ? "accent" : "border"})`,
            }}
          >
            {id}
          </div>
        )}
        renderNext={() => <div style={{ ...box, borderWidth: 0 }}>Done</div>}
      />
    </div>
  );
}
