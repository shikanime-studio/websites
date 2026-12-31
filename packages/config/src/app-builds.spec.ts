import type { Workspaces } from "./app-builds";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildOf, foldersOf } from "./app-builds";
import { appsIn, workspacesIn } from "./apps";

const count = 6;
const folderAt = (index: number) =>
  index === 0 ? "apps/one" : `packages/p${index}`;

/** An app and some packages, that use each other in any way, even in circles. */
const repository = fc
  .array(fc.array(fc.nat(count - 1)), { minLength: count, maxLength: count })
  .map((uses) => ({
    uses,
    workspaces: Object.fromEntries(
      uses.map((used, index) => [
        folderAt(index),
        {
          name: `n${index}`,
          dependencies: {
            effect: "catalog:runtime",
            ...Object.fromEntries(used.map((to) => [`n${to}`, "workspace:*"])),
          },
        },
      ]),
    ) satisfies Workspaces,
  }));

it("finds a folder exactly when a way leads there", async () => {
  await fc.assert(
    fc.property(repository, ({ uses, workspaces }) => {
      const found = foldersOf("apps/one", workspaces);
      const has = (index: number) => found.includes(folderAt(index));
      expect(has(0)).toBe(true);
      for (const [from, used] of uses.entries())
        if (has(from)) expect(used.every(has)).toBe(true);
      // Nothing is there without another one that uses it.
      for (const index of uses.keys())
        if (index > 0 && has(index))
          expect(
            uses.some((used, from) => has(from) && used.includes(index)),
          ).toBe(true);
    }),
  );
});

it("migrates the database of an app before it deploys the app", async () => {
  await fc.assert(
    fc.property(repository, fc.boolean(), ({ workspaces }, hasDatabase) => {
      const { deployCommand } = buildOf(
        { name: "one", hasDatabase },
        workspaces,
      );
      expect(deployCommand.startsWith("pnpm run db:migrate:remote && ")).toBe(
        hasDatabase,
      );
      expect(deployCommand.endsWith("pnpm run deploy")).toBe(true);
    }),
  );
});

const root = fileURLToPath(new URL("../../..", import.meta.url));
const workspaces = workspacesIn(root);

describe.each(appsIn(root))("$name", (app) => {
  const { pathIncludes } = buildOf(app, workspaces);

  const manifest: unknown = JSON.parse(
    readFileSync(join(root, "apps", app.name, "package.json"), "utf8"),
  );

  it.runIf(app.hasDatabase)("has the command that migrates it", () => {
    expect(manifest).toHaveProperty(["scripts", "db:migrate:remote"]);
  });

  it("watches only what is there", () => {
    const missing = pathIncludes.filter(
      (path) => !existsSync(join(root, path.replace(/\/\*$/, ""))),
    );
    expect(missing).toEqual([]);
  });

  it("starts no build for a change of another app", () => {
    const apps = pathIncludes.filter((path) => path.startsWith("apps/"));
    expect(apps).toEqual([`apps/${app.name}/*`]);
  });
});
