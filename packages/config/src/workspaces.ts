export interface Manifest {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export type Kind = "app" | "app with a database" | "package";

/** A catalog is always named: a bare `catalog:` says nothing of its use. */
const shared = /^(?:catalog:.|workspace:)/;

const everywhere = {
  lint: "eslint .",
  "lint:fix": "eslint . --fix",
  test: "vitest run",
  "test:watch": "vitest",
};

const online = {
  ...everywhere,
  deploy: "wrangler deploy",
  types: "wrangler types src/worker-configuration.d.ts",
  upload: "pnpm run build && wrangler versions upload",
  "test:e2e": "playwright test",
  "test:offline": "playwright test -c playwright.offline.config.ts",
};

const onVite = {
  build: "vite build",
  check: "tsc --noEmit",
  dev: "vite dev",
  preview: "vite preview",
  start: "vite dev",
};

/** Says before a deploy whether the live database still waits for a change. */
const withDatabase = {
  "db:pending": "node ../../packages/config/scripts/pending-migrations.ts",
};

/**
 * The scripts that a workspace has, and what they run, so that a command means
 * the same in each. A workspace can have others of its own.
 */
export const scripts: Record<Kind, Record<string, string>> = {
  app: { ...online, ...onVite },
  "app with a database": { ...online, ...onVite, ...withDatabase },
  package: everywhere,
};

/** Ambiguous: it was the local database in one app and the live one in another. */
const refused = ["db:migrate"];

/** The dependencies whose version is not from a named catalog. */
export function looseIn(manifest: Manifest): string[] {
  return Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  })
    .filter(([, version]) => !shared.test(version))
    .map(([name]) => `"${name}" is not from a named catalog`);
}

/** What sets a workspace apart from the others of its kind. */
export function faultsOf(kind: Kind, manifest: Manifest): string[] {
  const own = manifest.scripts ?? {};
  const wrong = Object.entries(scripts[kind])
    .filter(([name, command]) => own[name] !== command)
    .map(([name, command]) => `"${name}" does not run "${command}"`);
  const ambiguous = refused
    .filter((name) => name in own)
    .map((name) => `"${name}" does not say which database`);
  return [...wrong, ...ambiguous, ...looseIn(manifest)];
}
