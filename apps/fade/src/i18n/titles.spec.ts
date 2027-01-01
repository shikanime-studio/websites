import type { Title } from "./titles";
import { describe, expect, it } from "vitest";
import { plugins } from "../lib/plugins/plugins";
import { ScopeIds } from "../lib/scopes/scopes";
import { JoinedTools } from "../lib/workspace/joined-tools";
import { EditGroups } from "../lib/workspace/workspaces";
import { catalogs } from "./messages";
import { moduleMessages } from "./module-messages";

/** How long the name of a panel or a tool is at most. */
const MostWords = 3;
/** Japanese has no spaces, so its names are as short as they look. */
const MostSigns = 10;

const titles: readonly Title[] = [
  ...EditGroups.map((id) => `workspace.${id}` as const),
  ...JoinedTools.map(({ label }) => label),
  ...ScopeIds.map((id) => `scope.${id}` as const),
  ...(["versions", "steps", "photos", "tools", "ask"] as const).map(
    (id) => `panel.${id}` as const,
  ),
  ...(["info", "workspace.export", "filter", "match", "copy.title"] as const),
  ...(["retouch.heal", "reshape", "crop", "presets", "effects.own"] as const),
  ...plugins,
];

const wordsOf = (name: string) => name.trim().split(/\s+/u).length;

describe.each(["en", "fr", "ja"] as const)("the titles in %s", (language) => {
  const named: Readonly<Record<string, string>> = {
    ...catalogs[language],
    ...moduleMessages[language],
  };
  const nameOf = (title: Title): string => {
    if (typeof title === "string") return named[title] ?? "";
    return "own" in title ? title.own : (named[`module.${title.id}`] ?? "");
  };

  it("fit in a tab", () => {
    const tooLong = titles
      .map(nameOf)
      .filter((name) =>
        language === "ja"
          ? Array.from(name).length > MostSigns
          : wordsOf(name) > MostWords,
      );
    expect(tooLong).toEqual([]);
    expect(titles.map(nameOf)).not.toContain("");
  });
});
