import type { Metrics, PlacedNode, Wire } from "../../lib/edits/graph-layout";
import { IconButton } from "@astryxdesign/core/IconButton";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Eye, EyeOff, Image, Plus, ScanFace, Split } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { useStepActions } from "../../hooks/edits/useStepActions";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import {
  editActionAtom,
  selectedNodeAtom,
  stackAtom,
} from "../../lib/edits/edits-atoms";
import { layoutGraph } from "../../lib/edits/graph-layout";
import { MaskThumb } from "../masks/MaskThumb";

/** Two branches fit in the panel as it starts. */
const Wide: Metrics = {
  node: { width: 156, height: 36 },
  joint: { width: 112, height: 32 },
  gap: { x: 32, y: 6 },
};
/** Every button in it is as large as a finger. */
const Small: Metrics = {
  node: { width: 136, height: 44 },
  joint: { width: 104, height: 44 },
  gap: { x: 24, y: 8 },
};

/** Of the room that a panel has for it. */
type Shape = "wide" | "tall";

/** Without a shape, it is as high as a small window can spare. */
const viewClass = (shape: Shape | undefined): string => {
  if (!shape) return "border-border max-h-[18dvh] shrink-0 border-b";
  return shape === "wide" ? "h-full" : "h-full flex-col-reverse";
};

/**
 * The steps of the edit, from the photo on the left to the picture on the
 * right. What is chosen here is what the tools change.
 */
export function StepGraph({ shape }: { shape?: Shape }) {
  const t = useWords();
  const isSmall = useIsSmall();
  const metrics = isSmall ? Small : Wide;
  const graph = useAtomValue(stackAtom);
  const { id: selected } = useAtomValue(selectedNodeAtom);
  const { width, height, nodes, wires } = useMemo(
    () => layoutGraph(graph, metrics),
    [graph, metrics],
  );
  const actions = useStepActions();
  const retouches = actions.filter(({ isRetouch }) => isRetouch);
  const menuOf = (list: typeof actions) =>
    list.map(({ label, icon: Icon, isDisabled, run }) => ({
      ...{ id: label, label, isDisabled, onClick: run },
      icon: <Icon className="h-4 w-4" />,
    }));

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
      aria-label={t("panel.steps")}
      className={`bg-surface flex ${viewClass(shape)}`}
    >
      <div
        ref={ref}
        className="scrollbar-thin min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain"
      >
        <div
          className="relative mx-auto box-content p-1"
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
          <ol aria-label={t("graph")} className="relative m-0 list-none p-0">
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
          shape === "tall" ? "border-b" : "border-l"
        }`}
      >
        {isSmall ? (
          <MoreMenu
            label={t("graph.change")}
            icon={<Plus className="h-5 w-5" />}
            placement="above"
            alignment="end"
            items={menuOf(actions)}
          />
        ) : (
          <div
            role="group"
            aria-label={t("graph.change")}
            className={`grid gap-1 ${
              shape === "wide" ? "grid-cols-5" : "grid-cols-9"
            }`}
          >
            <MoreMenu
              label={t("graph.retouch")}
              icon={<ScanFace className="h-4 w-4" />}
              size="sm"
              placement="above"
              alignment="end"
              items={menuOf(retouches)}
            />
            {actions
              .filter(({ isRetouch }) => !isRetouch)
              .map(({ label, icon: Icon, isDisabled, run }) => (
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
  const t = useWords();
  const words = useEditWords();
  const dispatch = useAtomSet(editActionAtom);
  if (node.kind === "photo") {
    return (
      <div className="border-border studio-label flex h-full items-center justify-center gap-2 border">
        <Image aria-hidden className="h-4 w-4" />
        {t("photos.view")}
      </div>
    );
  }
  const choose = () => dispatch({ _tag: "select", id: node.id });
  if (node.kind === "branch") {
    return (
      <button
        type="button"
        aria-label={t("step.emptyBranch")}
        aria-pressed={isSelected}
        className={`studio-label h-full w-full cursor-pointer border border-dashed ${
          isSelected ? "border-accent-bg" : "border-border"
        }`}
        onClick={choose}
      >
        {t("step.empty")}
      </button>
    );
  }

  const step = node.kind === "layer" ? node.layer : node.split;
  const { id, visible } = step;
  const name = words.step(step.name);
  const blend = node.kind === "split" ? t(`blend.${node.split.blend}`) : "";
  const patch = { visible: !visible };
  return (
    <div className={nodeClass(isSelected, !visible)}>
      <button
        type="button"
        aria-label={
          node.kind === "layer"
            ? name
            : t("change.at", { step: name, change: blend })
        }
        aria-pressed={isSelected}
        className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 text-primary px-2 text-left text-sm"
        onClick={choose}
      >
        {node.kind === "layer" ? (
          <>
            <MaskThumb mask={node.layer.mask} range={node.layer.range} />
            <span className="truncate">{name}</span>
          </>
        ) : (
          <>
            <Split aria-hidden className="h-4 w-4 shrink-0" />
            <span className="studio-label truncate">{blend}</span>
          </>
        )}
      </button>
      <IconButton
        icon={
          visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />
        }
        label={t(visible ? "step.hide" : "step.show", { name })}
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
