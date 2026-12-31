import type { Instructions, Repository } from "./agents";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { faultsOfInstructions, pathsIn } from "./agents";

const root = fileURLToPath(new URL("../../..", import.meta.url));

/** Small models lose track of more. */
const limits = { mostLines: 160 };

const foldersIn = (group: string) =>
  readdirSync(join(root, group), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => `${group}/${name}`);

const apps = foldersIn("apps").filter((path) =>
  existsSync(join(root, path, "package.json")),
);
const skills = foldersIn(".agents/skills").map((path) => `${path}/SKILL.md`);

const pages = [".", "apps", "packages", ...apps, ...foldersIn("packages")]
  .map((folder) => (folder === "." ? "AGENTS.md" : `${folder}/AGENTS.md`))
  .filter((path) => existsSync(join(root, path)))
  .concat(skills);

const read = (path: string): Instructions => ({
  path,
  text: readFileSync(join(root, path), "utf8"),
});

const repository: Repository = {
  has: (path) => existsSync(join(root, path)),
  scriptsOf: (folder) => {
    const file = join(root, folder, "package.json");
    if (!existsSync(file)) return undefined;
    const { scripts = {} } = JSON.parse(readFileSync(file, "utf8")) as {
      scripts?: Record<string, string>;
    };
    return new Set(Object.keys(scripts));
  },
};

describe("what agents read in this repository", () => {
  it.each(pages)("%s is short, and names only what is there", (path) => {
    expect(faultsOfInstructions(read(path), repository, limits)).toEqual([]);
  });

  it.each(apps)("%s says how to work on it", (path) => {
    expect(pages).toContain(`${path}/AGENTS.md`);
  });

  it("leads to every skill from the first page", () => {
    expect(pathsIn(read("AGENTS.md"))).toEqual(expect.arrayContaining(skills));
  });
});

describe("the faults of instructions", () => {
  const word = fc.stringMatching(/^[a-z]{1,8}$/);
  const paths = fc.uniqueArray(
    fc
      .tuple(fc.constantFrom("apps", "packages"), word, word)
      .map((parts) => parts.join("/")),
    { maxLength: 8 },
  );
  const nothing: Repository = {
    has: () => false,
    scriptsOf: () => undefined,
  };

  it("are the paths that are gone, however they are named", async () => {
    await fc.assert(
      fc.property(paths, paths, fc.boolean(), (there, gone, isLink) => {
        const missing = gone.filter((path) => !there.includes(path));
        const text = [...there, ...missing]
          .map((path) => (isLink ? `[it](${path})` : `See \`${path}\`.`))
          .join("\n");
        expect(
          faultsOfInstructions(
            { path: "AGENTS.md", text },
            { ...nothing, has: (path) => there.includes(path) },
            limits,
          ),
        ).toEqual(missing.map((path) => `${path} is not there`));
      }),
    );
  });

  it("are the commands that a workspace does not have", async () => {
    await fc.assert(
      fc.property(word, word, fc.boolean(), (name, script, isThere) => {
        fc.pre(!["add", "exec", "install"].includes(script));
        const folder = `apps/${name}`;
        const own = new Set(isThere ? [script] : []);
        const page = {
          path: "AGENTS.md",
          text: `\`\`\`sh\npnpm -C ${folder} ${script}\n\`\`\``,
        };
        const scriptsOf = (asked: string) =>
          asked === folder ? own : undefined;
        expect(
          faultsOfInstructions(page, { ...nothing, scriptsOf }, limits),
        ).toHaveLength(isThere ? 0 : 1);
      }),
    );
  });

  it("are a description that agents can't read, or none", async () => {
    const words = fc.array(word, { minLength: 1, maxLength: 12 });
    const between = fc.constantFrom(" ", "\n  ", ", ", ": ", ":\n  ");
    await fc.assert(
      fc.property(words, between, fc.boolean(), (said, gap, isThere) => {
        const about = isThere ? `description:\n  ${said.join(gap)}\n` : "";
        const page = {
          path: ".agents/skills/it/SKILL.md",
          text: `---\nname: it\n${about}---\n\n# It: a skill\n`,
        };
        const isLost = !isThere || (gap.startsWith(":") && said.length > 1);
        expect(faultsOfInstructions(page, nothing, limits)).toHaveLength(
          isLost ? 1 : 0,
        );
      }),
    );
  });

  it("are too many lines", async () => {
    await fc.assert(
      fc.property(fc.nat(300), fc.nat(300), (count, mostLines) => {
        const text = "a\n".repeat(count + 1);
        expect(
          faultsOfInstructions({ path: "AGENTS.md", text }, nothing, {
            mostLines,
          }),
        ).toHaveLength(count + 1 > mostLines ? 1 : 0);
      }),
    );
  });

  it("leave alone what stands for something else", async () => {
    await fc.assert(
      fc.property(word, (name) => {
        const text = `\`apps/<${name}>/src\`, \`apps/*/${name}\`, \`src/${name}\``;
        expect(pathsIn({ path: "AGENTS.md", text })).toEqual([]);
        expect(
          pathsIn({ path: `apps/${name}/AGENTS.md`, text: "`src/lib`" }),
        ).toEqual([`apps/${name}/src/lib`]);
      }),
    );
  });
});
