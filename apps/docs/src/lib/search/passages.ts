import type { Markdown } from "@shikanime-studio/markdown";
import { byFile } from "./files";

type Passages = readonly Markdown.Passage[];

// The build reads these options as they are written, so none can be spread.
const inDocs = import.meta.glob<Passages>("../../../docs/**/*.md", {
  eager: true,
  import: "default",
  query: "?passages",
});
const inPackages = import.meta.glob<Passages>(
  "../../../../../packages/*/README.md",
  { eager: true, import: "default", query: "?passages" },
);

/** What each page says, by its file. All of it is loaded with this module. */
export const passages = byFile({ inDocs, inPackages });
