import type { Markdown } from "@shikanime-studio/markdown";
import { byFile } from "./files";

type Headings = readonly Markdown.Heading[];

// The build reads these options as they are written, so none can be spread.
const inDocs = import.meta.glob<Headings>("../../../docs/**/*.md", {
  eager: true,
  import: "default",
  query: "?headings",
});
const inPackages = import.meta.glob<Headings>(
  "../../../../../packages/*/README.md",
  { eager: true, import: "default", query: "?headings" },
);

/** The headings of each page, by its file in the repository. */
export const headings = byFile({ inDocs, inPackages });
