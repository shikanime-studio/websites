import type { Kind, Manifest } from "./workspaces";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { faultsOf, scripts } from "./workspaces";

const root = fileURLToPath(new URL("../../..", import.meta.url));

/** Not an app any more: it only sends people to Sorties. */
const leftAlone = ["apps/hikari"];

const kindOf = (path: string): Kind => {
  if (path.startsWith("packages/")) return "package";
  if (existsSync(join(root, path, "astro.config.mjs"))) return "site";
  return existsSync(join(root, path, "vite.config.ts")) ? "app" : "docs";
};

const workspaces = ["apps", "packages"]
  .flatMap((group) =>
    readdirSync(join(root, group)).map((name) => `${group}/${name}`),
  )
  .filter(
    (path) =>
      !leftAlone.includes(path) && existsSync(join(root, path, "package.json")),
  );

describe("every workspace of the repository", () => {
  it.each(workspaces)("%s is set up like the others", (path) => {
    const manifest = JSON.parse(
      readFileSync(join(root, path, "package.json"), "utf8"),
    ) as Manifest;
    expect(faultsOf(kindOf(path), manifest)).toEqual([]);
  });

  it.each(workspaces)("%s has the files that its tools read", (path) => {
    const missing = [
      "README.md",
      "eslint.config.ts",
      "tsconfig.json",
      "vitest.config.ts",
    ].filter((file) => !existsSync(join(root, path, file)));
    expect(missing).toEqual([]);
  });
});

describe("the faults of a workspace", () => {
  const kind = fc.constantFrom(...(Object.keys(scripts) as Kind[]));

  it("names every shared script that is missing or runs something else", async () => {
    await fc.assert(
      fc.property(kind, fc.string(), fc.nat(), (of, other, index) => {
        const names = Object.keys(scripts[of]);
        const name = names[index % names.length]!;
        fc.pre(other !== scripts[of][name]);
        const own = { ...scripts[of], [name]: other };
        expect(faultsOf(of, { scripts: own })).toHaveLength(1);
      }),
    );
  });

  it("allows scripts of its own", async () => {
    await fc.assert(
      fc.property(kind, fc.string(), (of, command) => {
        const own = { ...scripts[of], "test:own": command };
        expect(faultsOf(of, { scripts: own })).toEqual([]);
      }),
    );
  });

  it("takes versions only from the catalog and the repository", async () => {
    await fc.assert(
      fc.property(kind, fc.nat(), (of, major) => {
        const versions = {
          a: "catalog:",
          b: "workspace:*",
          c: `^${major}.0.0`,
        };
        expect(
          faultsOf(of, { scripts: scripts[of], dependencies: versions }),
        ).toEqual(['"c" has a version of its own']);
      }),
    );
  });
});
