export interface Manifest {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export type Kind = "app" | "package" | "site";

const shared = /^(?:catalog|workspace):/;

const everywhere = {
  lint: "eslint .",
  "lint:fix": "eslint . --fix",
  test: "vitest run",
  "test:watch": "vitest",
};

const online = {
  ...everywhere,
  deploy: "wrangler deploy",
  "test:e2e": "playwright test",
  types: "wrangler types src/worker-configuration.d.ts",
  upload: "pnpm run build && wrangler versions upload",
};

/**
 * The scripts that a workspace has, and what they run, so that a command means
 * the same in each. A workspace can have others of its own.
 */
export const scripts: Record<Kind, Record<string, string>> = {
  app: {
    ...online,
    build: "vite build",
    check: "tsc --noEmit",
    dev: "vite dev",
    preview: "vite preview",
    start: "vite dev",
    "test:offline": "playwright test -c playwright.offline.config.ts",
  },
  // Docs is a site that does not open without a connection.
  site: {
    ...online,
    build: "astro build",
    check: "astro check",
    dev: "astro dev",
    preview: "astro preview",
    start: "astro dev",
  },
  package: everywhere,
};

/** Ambiguous: it was the local database in one app and the live one in another. */
const refused = ["db:migrate"];

/** What sets a workspace apart from the others of its kind. */
export function faultsOf(kind: Kind, manifest: Manifest): string[] {
  const own = manifest.scripts ?? {};
  const wrong = Object.entries(scripts[kind])
    .filter(([name, command]) => own[name] !== command)
    .map(([name, command]) => `"${name}" does not run "${command}"`);
  const ambiguous = refused
    .filter((name) => name in own)
    .map((name) => `"${name}" does not say which database`);
  const loose = Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  })
    .filter(([, version]) => !shared.test(version))
    .map(([name]) => `"${name}" has a version of its own`);
  return [...wrong, ...ambiguous, ...loose];
}
