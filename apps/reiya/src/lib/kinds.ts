/** The kinds of things that Reiya holds, as they go in the address. */
export const KINDS = ["merchs", "events", "artists", "characters"] as const;

export type Kind = (typeof KINDS)[number];
