export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Between the key and its bubble, and between a bubble and the window's end. */
export const BubbleGap = 4;

/**
 * Where a bubble goes: in the middle above its key, or below where there is no
 * room above, and never past the sides of the window.
 */
export function placeBubble(
  key: Box,
  bubble: Pick<Box, "width" | "height">,
  windowWidth: number,
): Pick<Box, "left" | "top"> {
  const middle = key.left + (key.width - bubble.width) / 2;
  const furthest = windowWidth - bubble.width - BubbleGap;
  const above = key.top - bubble.height - BubbleGap;
  return {
    left: Math.max(BubbleGap, Math.min(middle, furthest)),
    top: above >= 0 ? above : key.top + key.height + BubbleGap,
  };
}
