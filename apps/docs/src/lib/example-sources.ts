const file = /\/([^/]+)\.tsx$/;

const sources = import.meta.glob<string>("../components/examples/*.tsx", {
  eager: true,
  import: "default",
  query: "?raw",
});

/** What each example is written like, by the name of its file. */
export const exampleSources: ReadonlyMap<string, string> = new Map(
  Object.entries(sources).map(([path, source]) => [
    file.exec(path)?.[1] ?? path,
    source.trimEnd(),
  ]),
);
