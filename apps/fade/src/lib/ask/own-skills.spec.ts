// @vitest-environment node
import { EffectWriting } from "@shikanime-studio/effects";
import { ModuleWriting } from "@shikanime-studio/modules/writing";
import { describe, expect, it } from "vitest";
import { registryWithTools } from "../../testings/assistant";
import { PAGE_POLICY } from "../config";
import { assistantToolsAtom } from "../plugins/plugin-atoms";
import { plugins } from "../plugins/plugins";
import { ownSkills } from "./own-skills";

const Setting =
  /`([a-zA-Z]+)\.([a-zA-Z]+)`(?: (?:up to )?(-?[\d.]+))?(?: to (-?[\d.]+))?/g;
const ToolName = /`([a-z]+_[a-z]+)`/g;

describe("the skills of Fade", () => {
  // What it says of effects are their own names, which their tests draw with.
  const ofCode = [EffectWriting, ModuleWriting];
  const ofPhotos = ownSkills
    .map(({ skill }) => skill)
    .filter(({ instructions }) => !ofCode.includes(instructions));

  it.each(ofPhotos.map((skill) => [skill.name, skill] as const))(
    "%s names only settings and tools that there are",
    (_, { instructions }) => {
      const settings = [...instructions.matchAll(Setting)];
      for (const [, id, param = "", ...values] of settings) {
        const spec = plugins.find((module) => module.id === id)?.params[param];
        expect(spec, `${id}.${param}`).toBeDefined();
        for (const value of values) {
          if (value === undefined || !spec) continue;
          // A full stop may end the sentence.
          const amount = Number.parseFloat(value);
          expect(amount).toBeGreaterThanOrEqual(spec.min);
          expect(amount).toBeLessThanOrEqual(spec.max);
        }
      }
      const ids = registryWithTools()
        .get(assistantToolsAtom)
        .map(({ id }) => id);
      for (const [, tool] of instructions.matchAll(ToolName)) {
        expect(ids).toContain(tool);
      }
      expect(settings.length).toBeGreaterThan(0);
      expect(instructions.length).toBeLessThan(PAGE_POLICY.ask.longestSkill);
    },
  );

  it("have names of their own", () => {
    const names = ownSkills.map(({ skill }) => skill.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
