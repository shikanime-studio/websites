import type { ComponentType } from "react";

const file = /\/([^/]+)\.tsx$/;
const nameOf = (path: string): string => file.exec(path)?.[1] ?? path;

const byName = <Value>(modules: Record<string, Value>): Map<string, Value> =>
  new Map(
    Object.entries(modules).map(([path, value]) => [nameOf(path), value]),
  );

/** Every example, by the name of its file. */
export const examples = byName(
  import.meta.glob<ComponentType>("../components/examples/*.tsx", {
    eager: true,
    import: "default",
  }),
);
