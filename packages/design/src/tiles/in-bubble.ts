import type { TilePanel } from "./tiles-context";

/** What the bubble of a title says: its name, and all that is wrong. */
export const inBubble = (
  name: string,
  { trouble }: Pick<TilePanel, "trouble">,
): string => (trouble ? `${name}. ${trouble.said}` : name);
