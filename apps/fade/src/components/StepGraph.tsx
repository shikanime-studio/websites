import type { LucideIcon } from "lucide-react";
import type { NewLayerKind } from "../lib/edits";
import type { Metrics, PlacedNode, Wire } from "../lib/graph-layout";
import type { Dock } from "../lib/panels";
import { IconButton } from "@astryxdesign/core/IconButton";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  ArrowLeft,
  ArrowRight,
  Blend,
  Brush,
  Circle,
  Eye,
  EyeOff,
  Plus,
  Split as SplitIcon,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { useIsSmall } from "../hooks/useIsPhone";
import {
  activeEditsAtom,
  editActionAtom,
  selectedNodeAtom,
  stackAtom,
} from "../lib/edits-atoms";
import { layoutGraph } from "../lib/graph-layout";
import { stepActionAtom } from "../lib/step-atoms";
import { shownToolAtom } from "../lib/workspace-atoms";
import { BlendLabels } from "./blend-labels";
import { MaskThumb } from "./MaskThumb";

const Wide: Metrics = {
  node: { width: 156, height: 48 },
  joint: { width: 112, height: 36 },
  gap: { x: 40, y: 12 },
};
/** Every button in it is as large as a finger. */
const Small: Metrics = {
  node: { width: 136, height: 44 },
  joint: { width: 104, height: 44 },
  gap: { x: 24, y: 8 },
};

interface Action {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly isDisabled: boolean;
  readonly run: () => void;
}

const NewLayers: ReadonlyArray<readonly [NewLayerKind, string, LucideIcon]> = [
  ["linear", "Add linear", Blend],
  ["radial", "Add radial", Circle],
  ["brush", "Add brush", Brush],
];

/** What can be done where the graph is chosen. */
function useActions(): readonly Action[] {
  const isLoading = useAtomValue(activeEditsAtom) === null;
  const node = useAtomValue(selectedNodeAtom);
  const [can, act] = useAtom(stepActionAtom);
  const dispatch = useAtomSet(editActionAtom);
  const showTool = useAtomSet(shownToolAtom);

  return [
    ...NewLayers.map(([kind, label, icon]) => ({
      ...{ label, icon, isDisabled: isLoading },
      run: () => {
        dispatch({ _tag: "addLayer", kind, after: node.id });
        // Where it goes comes before what it does.
        showTool({ workspace: "color", tool: "step" });
        showTool({ workspace: "effects", tool: "step" });
      },
    })),
    {
      ...{ label: "Split", icon: SplitIcon, isDisabled: !can.split },
      run: () => act({ _tag: "split" }),
    },
    {
      ...{ label: "Move earlier", icon: ArrowLeft, isDisabled: !can.earlier },
      run: () => act({ _tag: "earlier" }),
    },
    {
      ...{ label: "Move later", icon: ArrowRight, isDisabled: !can.later },
      run: () => act({ _tag: "later" }),
    },
    {
      label: `Remove ${"steps" in node ? "branch" : node.name}`,
      ...{ icon: Trash2, isDisabled: !can.remove },
      run: () => act({ _tag: "remove" }),
    },
  ];
}

/** Without a dock, it is as high as a small window can spare. */
const viewClass = (dock: Dock | undefined): string => {
  if (!dock) return "border-border max-h-[18dvh] shrink-0 border-b";
  return dock === "bottom" ? "h-full" : "h-full flex-col-reverse";
};

/**
 * The steps of the edit, from the photo on the left to the picture on the
 * right. What is chosen here is what the tools change.
 */
export function StepGraph({ dock }: { dock?: Dock }) {
  const isSmall = useIsSmall();
  const metrics = isSmall ? Small : Wide;
  const graph = useAtomValue(stackAtom);
  const { id: selected } = useAtomValue(selectedNodeAtom);
  const { width, height, nodes, wires } = useMemo(
    () => layoutGraph(graph, metrics),
    [graph, metrics],
  );
  const actions = useActions();

  const ref = useRef<HTMLDivElement>(null);
  const at = nodes.find(({ id }) => id === selected);
  const [middleX, middleY] = at
    ? [at.x + at.width / 2, at.y + at.height / 2]
    : [0, 0];
  useEffect(() => {
    const view = ref.current;
    if (!view) return;
    view.scrollTo({
      left: middleX - view.clientWidth / 2,
      top: middleY - view.clientHeight / 2,
      behavior: "smooth",
    });
  }, [selected, middleX, middleY]);

  return (
    <section
      aria-label="Steps"
      className={`bg-surface flex ${viewClass(dock)}`}
    >
      <div
        ref={ref}
        className="scrollbar-thin min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain"
      >
        <div
          className="relative mx-auto box-content p-3"
          style={{ width, height }}
        >
          <svg
            aria-hidden
            className="text-secondary pointer-events-none absolute"
            fill="none"
            height={height}
            stroke="currentColor"
            width={width}
          >
            {wires.map((wire) => {
              const path = pathOf(wire);
              return <path key={path} d={path} opacity={0.6} />;
            })}
          </svg>
          <ol aria-label="Graph" className="relative m-0 list-none p-0">
            {nodes.map((node) => (
              <li
                key={node.id}
                className="absolute"
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  height: node.height,
                }}
              >
                <GraphNode node={node} isSelected={node.id === selected} />
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div
        className={`border-border flex shrink-0 items-center p-1 ${
          dock === "left" || dock === "right" ? "border-b" : "border-l"
        }`}
      >
        {isSmall ? (
          <MoreMenu
            label="Change steps"
            icon={<Plus className="h-5 w-5" />}
            placement="above"
            alignment="end"
            items={actions.map(({ label, icon: Icon, isDisabled, run }) => ({
              ...{ id: label, label, isDisabled, onClick: run },
              icon: <Icon className="h-4 w-4" />,
            }))}
          />
        ) : (
          <div role="group" aria-label="Change steps" className={`grid gap-1 ${
              dock === "bottom" ? "grid-cols-4" : "grid-cols-8"
            }`}>
            {actions.map(({ label, icon: Icon, isDisabled, run }) => (
              <IconButton
                key={label}
                icon={<Icon className="h-4 w-4" />}
                isDisabled={isDisabled}
                label={label}
                size="sm"
                tooltip={label}
                variant="ghost"
                onClick={run}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** A wire leaves and arrives level, and bends in between. */
function pathOf({ from, to }: Wire): string {
  if (from.y === to.y) return `M${from.x},${from.y}H${to.x}`;
  // A long one bends at its end, clear of the steps beside it.
  const bend = Math.min(40, to.x - from.x);
  const isApart = to.x - from.x > bend;
  const [start, end] = isApart ? [to.x - bend, to.x] : [from.x, to.x];
  const middle = (start + end) / 2;
  return `M${from.x},${from.y}H${start}C${middle},${from.y} ${middle},${to.y} ${end},${to.y}`;
}

const nodeClass = (isSelected: boolean, isFaint: boolean) =>
  `bg-card flex h-full items-center border ${
    isSelected ? "border-accent-bg" : "border-border"
  } ${isFaint ? "opacity-50" : ""}`;

function GraphNode({
  node,
  isSelected,
}: {
  node: PlacedNode;
  isSelected: boolean;
}) {
  const dispatch = useAtomSet(editActionAtom);
  if (node.kind === "photo") {
    return (
      <div className="border-border studio-label flex h-full items-center justify-center border">
        Photo
      </div>
    );
  }
  const choose = () => dispatch({ _tag: "select", id: node.id });
  if (node.kind === "branch") {
    return (
      <button
        type="button"
        aria-label="Empty branch"
        aria-pressed={isSelected}
        className={`studio-label h-full w-full cursor-pointer border border-dashed ${
          isSelected ? "border-accent-bg" : "border-border"
        }`}
        onClick={choose}
      >
        Empty
      </button>
    );
  }

  const step = node.kind === "layer" ? node.layer : node.split;
  const { id, name, visible } = step;
  const patch = { visible: !visible };
  return (
    <div className={nodeClass(isSelected, !visible)}>
      <button
        type="button"
        aria-label={
          node.kind === "layer"
            ? name
            : `${name}: ${BlendLabels[node.split.blend].name}`
        }
        aria-pressed={isSelected}
        className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 text-primary px-2 text-left text-sm"
        onClick={choose}
      >
        {node.kind === "layer" ? (
          <>
            <MaskThumb mask={node.layer.mask} />
            <span className="truncate">{name}</span>
          </>
        ) : (
          <span className="studio-label truncate">
            {BlendLabels[node.split.blend].name}
          </span>
        )}
      </button>
      <IconButton
        icon={
          visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />
        }
        label={`${visible ? "Hide" : "Show"} ${name}`}
        size="sm"
        variant="ghost"
        onClick={() =>
          dispatch(
            node.kind === "layer"
              ? { _tag: "patchLayer", id, patch }
              : { _tag: "patchSplit", id, patch },
          )
        }
      />
    </div>
  );
}
