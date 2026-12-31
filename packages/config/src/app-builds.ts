import type { Manifest } from "./workspaces.ts";

/** A folder of the repository, such as `packages/sdk`, and what it declares. */
export type Workspaces = Readonly<Record<string, Manifest & { name: string }>>;

export interface App {
  readonly name: string;
  readonly hasDatabase: boolean;
}

/** What Cloudflare runs for an app after a merge, and which changes start it. */
export interface AppBuild {
  readonly rootDirectory: string;
  readonly buildCommand: string;
  readonly deployCommand: string;
  readonly pathIncludes: string[];
  readonly pathExcludes: string[];
}

/** They decide which versions every app gets. */
const everywhere = ["package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"];

const usedBy = (manifest: Manifest | undefined): string[] =>
  Object.entries({ ...manifest?.dependencies, ...manifest?.devDependencies })
    .filter(([, version]) => version.startsWith("workspace:"))
    .map(([name]) => name);

/** The folders of what a workspace uses, and of what those use in turn. */
export function foldersOf(folder: string, workspaces: Workspaces): string[] {
  const folderOf = new Map(
    Object.entries(workspaces).map(([path, { name }]) => [name, path]),
  );
  // A set goes on with what is added while it is read.
  const found = new Set([folder]);
  for (const path of found)
    for (const name of usedBy(workspaces[path])) {
      const next = folderOf.get(name);
      if (next !== undefined) found.add(next);
    }
  return [...found].sort();
}

/** Docs shows the README of every package. */
const readsAllPackages = "docs";

const watchedBy = (app: string, workspaces: Workspaces) => {
  const folders = foldersOf(`apps/${app}`, workspaces);
  if (app !== readsAllPackages) return folders;
  return [...folders.filter((path) => path.startsWith("apps/")), "packages"];
};

/**
 * How an app goes live. The free plan has few minutes, so a change that the app
 * is not made of starts no build. The migrations of a commit come before its
 * code, in the same build. When one fails, the app stays as it is.
 */
export function buildOf(app: App, workspaces: Workspaces): AppBuild {
  const watched = watchedBy(app.name, workspaces);
  return {
    rootDirectory: `apps/${app.name}`,
    buildCommand: "pnpm run build",
    deployCommand: app.hasDatabase
      ? "pnpm run db:migrate:remote && pnpm run deploy"
      : "pnpm run deploy",
    pathIncludes: [...watched.map((path) => `${path}/*`), ...everywhere],
    pathExcludes: [`apps/${app.name}/tests/*`, "*.spec.ts", "*.spec.tsx"],
  };
}
