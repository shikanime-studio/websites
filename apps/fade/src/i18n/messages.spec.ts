import { catalogFaults } from "@shikanime-studio/design/i18n";
import { accessWords } from "@shikanime-studio/foundation/access/words";
import { planningWords } from "@shikanime-studio/foundation/planning/words";
import { sendingWords } from "@shikanime-studio/foundation/sending/words";
import { slidersOf } from "@shikanime-studio/images";
import { tools } from "@shikanime-studio/mcp/fade";
import { describe, expect, it } from "vitest";
import { plugins } from "../lib/plugins/plugins";
import { builtinPresets } from "../lib/presets/presets";
import { explainMessages } from "./explain-messages";
import { catalogs } from "./messages";
import { moduleMessages } from "./module-messages";

it("says the same in every language", () => {
  expect(
    catalogFaults(catalogs, { ofAssistant: /(?:^|\.)(?:ask|making)(?:\.|$)/ }),
  ).toEqual([]);
});

describe("the names that come from elsewhere", () => {
  it.each([accessWords, planningWords, sendingWords])(
    "leaves the words of what apps share as they are",
    (shared) => {
      expect(catalogs).toMatchObject(shared);
    },
  );

  it("has each module, with its settings, as it names itself", () => {
    const named = plugins.flatMap((plugin) => {
      const { id, label, hint, controls = [] } = plugin;
      return [
        [`module.${id}`, label],
        ...(hint === undefined ? [] : [[`hint.${id}`, hint]]),
        ...controls.map((control) => [
          `control.${control.label}`,
          control.label,
        ]),
        ...slidersOf(plugin).flatMap(([param, spec]) => [
          [`param.${id}.${param}`, spec.label],
          ...(spec.group === undefined
            ? []
            : [[`group.${spec.group}`, spec.group]]),
        ]),
      ];
    });
    expect(moduleMessages.en).toEqual(Object.fromEntries(named));
  });

  it("has each tool of an assistant, and each preset", () => {
    const named = [
      ...Object.entries(tools).map(([id, { title }]) => [
        `assistant.tool.${id}`,
        title,
      ]),
      ...builtinPresets.map(({ id, name }) => [`preset.${id}`, name]),
    ];
    expect(catalogs.en).toMatchObject(Object.fromEntries(named));
  });
});

it("explains each module, so that none is only a name", () => {
  const explained = Object.keys(explainMessages.en);
  const modules = plugins.map(({ id }) => `explain.${id}`);
  expect(explained).toEqual(expect.arrayContaining(modules));
});
