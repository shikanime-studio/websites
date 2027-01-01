import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { entriesOf } from "./packages";
import { describeExports, readProgram } from "./types";

const block = /^```(example|props)\n(\w+)/gm;
/** Parts that have no look, or that only stand inside another one. */
const without = [
  "StudioFacts",
  "StudioHead",
  "StudioWrittenHead",
  "StudioThemeColor",
  "StudioApps",
  "StudioSearchKey",
  "StudioSearchLine",
  "StudioSkip",
  "AssistantIcon",
  "BellIcon",
  "GuideIcon",
  "HomeIcon",
  "LeavingIcon",
  "ListIcon",
  "NewIcon",
  "SearchIcon",
  "SettingsIcon",
  "WarningIcon",
];

const pages = readdirSync("docs/design", { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".md"))
  .map((file) => readFileSync(`docs/design/${file}`, "utf8"));
const asked = (kind: string) =>
  pages.flatMap((page) =>
    Array.from(page.matchAll(block)).flatMap(([, of, name = ""]) =>
      of === kind ? [name] : [],
    ),
  );

const main = entriesOf("design").filter(({ specifier }) =>
  /\/(?:design|graph|list|settings|tiles)$/.test(specifier),
);

describe("the design system", () => {
  it("tells the options of every component that apps can use", () => {
    const files = main.map(({ file }) => file);
    const program = readProgram(files);
    const components = files
      .flatMap((file) => describeExports(program, file))
      .filter(({ kind }) => kind === "component")
      .map(({ name }) => name)
      .filter((name) => !without.includes(name));
    expect(asked("props").toSorted()).toEqual(components.toSorted());
  }, 60_000);

  it("shows every example that is written", () => {
    const examples = readdirSync("src/components/examples").map((file) =>
      file.replace(/\.tsx$/, ""),
    );
    // `contribute.md` shows how to ask for one.
    expect([...new Set(asked("example"))].toSorted()).toEqual(
      examples.toSorted(),
    );
  });
});
