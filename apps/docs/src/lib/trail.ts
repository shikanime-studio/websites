import type { DocsPage } from "./pages";
import { trailOf } from "@shikanime-studio/guide/order";
import { sections } from "../data/sections";

/**
 * The pages that lead to a path, and itself. The first step is the section, by
 * its name in the navigation bar.
 */
export const namedTrailOf = (pages: readonly DocsPage[], path: string) =>
  trailOf(pages, path).map((step) => ({
    path: step.path,
    label:
      sections.find((section) => section.path === step.path)?.label ??
      step.label,
  }));
