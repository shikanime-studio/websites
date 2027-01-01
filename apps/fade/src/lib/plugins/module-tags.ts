import { LookTags } from "@shikanime-studio/effects/tags";

/** What to find a module by. */

/** Those that change while someone uses Fade. */
export const StateTags = ["new", "added", "update", "off"] as const;
export type StateTag = (typeof StateTags)[number];

/** In the order that a filter shows them. */
export const ModuleTags = [
  ...LookTags,
  "preset",
  "action",
  "panel",
  ...StateTags,
  ...(["preview", "export", "assistant", "keymap"] as const),
] as const;
export type ModuleTag = (typeof ModuleTags)[number];
