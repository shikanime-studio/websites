import type { BlendModes } from "@shikanime-studio/images";

/** How branches become one picture again, in words. */
export const BlendLabels: Readonly<
  Record<
    (typeof BlendModes)[number],
    { readonly name: string; readonly hint: string }
  >
> = {
  add: { name: "Add", hint: "All that the branches change, added up." },
  mix: { name: "Mix", hint: "The same share of each branch." },
  lighten: { name: "Lighten", hint: "The lightest of each color." },
  darken: { name: "Darken", hint: "The darkest of each color." },
};
