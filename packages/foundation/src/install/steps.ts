import type { Menu } from "./way";

/** The words that say what to press in each menu. */
export const installSteps = {
  browser: "installInBrowser",
  share: "installInShare",
  file: "installInFile",
} as const satisfies Record<Menu, string>;
