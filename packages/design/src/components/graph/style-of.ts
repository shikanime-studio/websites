import type { Place } from "../../graph/graph-layout";

/** Puts something in its place in the graph. */
export const styleOf = ({ x, y, width, height }: Place) => ({
  ...{ left: x, top: y },
  ...{ width, height },
});
