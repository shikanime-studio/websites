import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import {
  explainedBy,
  Homes,
  JoinedTools,
  joinedWith,
  orderOf,
  toolOfModule,
} from "./joined-tools";
import { workspaceOf } from "./workspaces";

const modules = plugins.map(({ id }) => id);
const parts = JoinedTools.flatMap((tool) => tool.parts);

describe("the joined tools", () => {
  it("have modules that there are, each in one of them", () => {
    expect(new Set(parts).size).toBe(parts.length);
    expect(modules).toEqual(expect.arrayContaining([...parts]));
    expect(modules).toEqual(expect.arrayContaining(Object.keys(Homes)));
  });

  it("fold only modules of their own, and never all of them", () => {
    for (const { parts, folded = [] } of JoinedTools) {
      expect(parts).toEqual(expect.arrayContaining([...folded]));
      expect(folded.length).toBeLessThan(parts.length);
    }
  });

  it("are where each of their modules is", () => {
    for (const plugin of plugins) {
      const joined = joinedWith(plugin.id);
      if (joined) expect(workspaceOf(plugin)).toBe(joined.group);
    }
  });
});

describe("toolOfModule", () => {
  it("is the joined tool, or the module by itself", async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.constantFrom(...modules), fc.string()), (id) => {
        const tool = JoinedTools.find(({ parts }) => parts.includes(id));
        expect(toolOfModule(id)).toBe(tool?.id ?? id);
      }),
    );
  });
});

describe("explainedBy", () => {
  it("leaves out what is folded, and never explains nothing", () => {
    for (const { id, parts, folded = [] } of JoinedTools) {
      const explained = explainedBy(id);
      expect(explained.length).toBeGreaterThan(0);
      expect(new Set([...explained, ...folded])).toEqual(new Set(parts));
    }
  });
});

describe("orderOf", () => {
  it("puts what people add after all of Fade", async () => {
    const own = JoinedTools.map(({ id }) => orderOf(id));
    const added = fc.string().map((id) => `added-${id}`);
    await fc.assert(
      fc.property(added, (id) => {
        expect(orderOf(id)).toBeGreaterThan(Math.max(...own));
      }),
    );
  });
});
