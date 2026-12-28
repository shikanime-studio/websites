import type { PlacedNode } from "../../lib/edits/graph-layout";
import { useEffect, useRef } from "react";

/** Scrolls what it is put on, so that the node is in the middle of it. */
export function useNodeInView(node: PlacedNode | undefined) {
  const ref = useRef<HTMLDivElement>(null);
  const id = node?.id;
  const middleX = node ? node.x + node.width / 2 : 0;
  const middleY = node ? node.y + node.height / 2 : 0;
  useEffect(() => {
    const view = ref.current;
    if (!view) return;
    view.scrollTo({
      left: middleX - view.clientWidth / 2,
      top: middleY - view.clientHeight / 2,
      behavior: "smooth",
    });
  }, [id, middleX, middleY]);
  return ref;
}
