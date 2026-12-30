import type { Page } from "./navigation";
import { sections } from "../data/sections";
import { trailOf } from "./navigation";

/**
 * The pages that lead to a path, and itself. The first step is the section, by
 * its name in the navigation bar.
 */
export const namedTrailOf = (pages: readonly Page[], path: string) =>
  trailOf(pages, path).map((step) => ({
    path: step.path,
    label:
      sections.find((section) => section.path === step.path)?.label ??
      step.label,
  }));
