import type { Kind, Manifest } from "./workspaces";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { faultsOf, looseIn, scripts } from "./workspaces";

const root = fileURLToPath(new URL("../../..", import.meta.url));

const kindOf = (path: string): Kind => {
  if (path.startsWith("packages/")) return "package";
  return existsSync(join(root, path, "migrations"))
    ? "app with a database"
    : "app";
};

const manifestOf = (path: string) =>
  JSON.parse(
    readFileSync(join(root, path, "package.json"), "utf8"),
  ) as Manifest;

const workspaces = ["apps", "packages"]
  .flatMap((group) =>
    readdirSync(join(root, group)).map((name) => `${group}/${name}`),
  )
  .filter((path) => existsSync(join(root, path, "package.json")));

describe("every workspace of the repository", () => {
  it.each(workspaces)("%s is set up like the others", (path) => {
    expect(faultsOf(kindOf(path), manifestOf(path))).toEqual([]);
  });

  it("shares its catalogs with the root", () => {
    expect(looseIn(manifestOf("."))).toEqual([]);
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

  it("takes versions only from named catalogs and the repository", async () => {
    await fc.assert(
      fc.property(
        kind,
        fc.stringMatching(/^[a-z]+$/),
        fc.nat(),
        (of, name, major) => {
          const versions = {
            a: `catalog:${name}`,
            b: "workspace:*",
            c: `^${major}.0.0`,
            d: "catalog:",
          };
          expect(
            faultsOf(of, { scripts: scripts[of], dependencies: versions }),
          ).toEqual([
            '"c" is not from a named catalog',
            '"d" is not from a named catalog',
          ]);
        },
      ),
    );
  });
});
