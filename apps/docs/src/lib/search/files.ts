const start = "../../../../../";
const own = "../../../";

/** What globs beside this module found, by each file's path in the repository. */
export const byFile = <A>({
  inDocs,
  inPackages,
}: {
  readonly inDocs: Readonly<Record<string, A>>;
  readonly inPackages: Readonly<Record<string, A>>;
}): ReadonlyMap<string, A> =>
  new Map([
    ...Object.entries(inDocs).map(
      ([path, found]) =>
        [`apps/docs/${path.slice(own.length)}`, found] as const,
    ),
    ...Object.entries(inPackages).map(
      ([path, found]) => [path.slice(start.length), found] as const,
    ),
  ]);
