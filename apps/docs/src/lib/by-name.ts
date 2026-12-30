const file = /\/([^/]+)\.tsx$/;
const nameOf = (path: string): string => file.exec(path)?.[1] ?? path;

/** What files give, by their names without the folder and the ending. */
export const byName = <Value>(
  modules: Record<string, Value>,
): Map<string, Value> =>
  new Map(
    Object.entries(modules).map(([path, value]) => [nameOf(path), value]),
  );
