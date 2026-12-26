/** The tabs of the page of what one follows, as they go in the address. */
export const FOLLOWING_TABS = [
  "merchs",
  "events",
  "artists",
  "characters",
] as const;

export type FollowingTab = (typeof FOLLOWING_TABS)[number];

const known: ReadonlySet<unknown> = new Set(FOLLOWING_TABS);

export const isFollowingTab = (text: unknown): text is FollowingTab =>
  known.has(text);
