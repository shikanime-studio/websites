import type { Markdown } from "@shikanime-studio/markdown";

type Headings = readonly Markdown.Heading[];

const start = "../../../../../";
const own = "../../../";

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
export const headings: ReadonlyMap<string, Headings> = new Map([
  ...Object.entries(inDocs).map(
    ([path, found]) => [`apps/docs/${path.slice(own.length)}`, found] as const,
  ),
  ...Object.entries(inPackages).map(
    ([path, found]) => [path.slice(start.length), found] as const,
  ),
]);
