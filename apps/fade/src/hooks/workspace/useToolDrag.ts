import type { GripOf } from "@shikanime-studio/design/tiles";
import type { Box, Point } from "@shikanime-studio/design/tiles/grid-boxes";
import type { ToolTarget } from "../../lib/workspace/panel-atoms";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { usePointerDrag } from "@shikanime-studio/design/tiles";
import { targetAt } from "@shikanime-studio/design/tiles/grid-boxes";
import { askedGroupAtom } from "../../lib/workspace/group-atoms";
import { heldToolAtom, placedAtom } from "../../lib/workspace/panel-atoms";
import { canChange, groupWith } from "../../lib/workspace/tool-groups";
import { useToolGroups } from "./useToolGroups";

/** Marks the tab of a group, its tools, and each of those, with their ids. */
export const GroupTabAttribute = "data-group-tab";
export const GroupAttribute = "data-tool-group";
export const ToolAttribute = "data-tool";

/** Only the button that folds it. A finger that starts there scrolls. */
const byFold: GripOf = ({ target, currentTarget, pointerType }) => {
  const fold = currentTarget.querySelector("button[aria-expanded]");
  const isOn =
    target instanceof Element &&
    fold?.contains(target) === true &&
    pointerType !== "touch";
  return isOn ? fold : null;
};

/** What takes a tool to a group that is not there yet, in place of an id. */
export const NewGroup = "new";

/** How high the mark between two tools is. */
const ToolMark = 4;

/** What a point is on that has an attribute, and what that says. */
function under({ x, y }: Point, attribute: string, area: DOMRect) {
  const element = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>(`[${attribute}]`);
  const id = element?.getAttribute(attribute);
  if (!element || !id) return null;
  const { left, top, width, height } = element.getBoundingClientRect();
  const box: Box = {
    ...{ left: left - area.left, top: top - area.top, width, height },
  };
  return { id, box, element };
}

/** The tool after one, in the same group. */
const after = (tool: Element): string | undefined =>
  tool.nextElementSibling?.getAttribute(ToolAttribute) ?? undefined;

/**
 * In which group, and between which of its tools, a point is. It is undefined
 * outside of all groups, and null where the tool can't go.
 */
function groupAt(
  point: Point,
  area: DOMRect,
  now: string | undefined,
): ToolTarget | null | undefined {
  const tab = under(point, GroupTabAttribute, area);
  if (tab)
    return canChange(tab.id) && tab.id !== now
      ? { spot: { _tag: "group", id: tab.id }, mark: tab.box }
      : null;
  const group = under(point, GroupAttribute, area);
  if (!group) return undefined;
  if (!canChange(group.id)) return null;
  const tool = under(point, ToolAttribute, area);
  if (!tool) return { spot: { _tag: "group", id: group.id }, mark: group.box };
  const { left, top, width, height } = tool.box;
  const isAbove = point.y - area.top < top + height / 2;
  return {
    spot: {
      ...{ _tag: "group", id: group.id },
      before: isAbove ? tool.id : after(tool.element),
    },
    mark: {
      ...{ left, width, height: ToolMark },
      top: isAbove ? top : top + height - ToolMark,
    },
  };
}

/**
 * What moves a tool when its name is dragged: between the others, into another
 * group, or out to a panel of its own.
 */
export function useToolDrag(id: string) {
  const { groups, changeGroup, standAlone } = useToolGroups();
  const ask = useAtomSet(askedGroupAtom);
  const placed = useAtomValue(placedAtom);
  const [held, hold] = useAtom(heldToolAtom);
  const isHeld = held?.id === id;

  const targetOf = (point: Point, area: DOMRect): ToolTarget | null => {
    const inGroup = groupAt(point, area, groupWith(groups, id)?.id);
    if (inGroup !== undefined || !placed) return inGroup ?? null;
    const { left, top, width, height } = area;
    const target = targetAt(
      { x: point.x - left, y: point.y - top },
      { left: 0, top: 0, width, height },
      placed,
    );
    if (!target || target.spot._tag === "within") return null;
    return { spot: target.spot, mark: target.mark };
  };
  const letGo = ({ spot }: ToolTarget) => {
    if (spot._tag !== "group") standAlone(id, spot);
    else if (spot.id === NewGroup) ask({ isNew: true, tools: [id] });
    else
      changeGroup({
        ...{ _tag: "move", tool: id, to: spot.id, before: spot.before },
      });
  };
  const handlers = usePointerDrag({
    gripOf: byFold,
    isHeld,
    onMove: ({ area, ...point }) => hold({ id, to: targetOf(point, area) }),
    onDrop: () => held?.to && letGo(held.to),
    onEnd: () => hold(null),
  });

  return { isHeld, handlers };
}
