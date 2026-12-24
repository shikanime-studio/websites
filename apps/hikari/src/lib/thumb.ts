/** The flat colours of shikanime.studio that stand in for a missing photo. */
export const THUMB_COLORS = [
  "#f5712c",
  "#58c7f3",
  "#ffd200",
  "#71ead2",
  "#ec8c78",
] as const;

/** The colour of a commission: always the same one for the same commission. */
export function thumbColor(id: number): string {
  return THUMB_COLORS[id % THUMB_COLORS.length] ?? THUMB_COLORS[0];
}
