// @vitest-environment node
import { describe, expect, it } from "vitest";
import { registryWithTools } from "../../testings/assistant";
import { assistantToolsAtom } from "../plugins/plugin-atoms";
import { wordsOf } from "./tool-words";

describe("what a model is told of Fade's tools", () => {
  const tools = registryWithTools().get(assistantToolsAtom);

  it.each(tools.map((tool) => [tool.id, tool] as const))(
    "%s says what it does and takes, but not from which version",
    (_, tool) => {
      const told = wordsOf(tool);
      expect(told?.description).toMatch(/\w/);
      expect(told?.inputSchema).toMatchObject({ type: "object" });
      const { properties } = { properties: {}, ...told?.inputSchema };
      expect(properties).not.toHaveProperty("base");
    },
  );

  it("tells the commands of an edit once", () => {
    const told = tools.map((tool) => JSON.stringify(wordsOf(tool)));
    expect(told.filter((words) => words.includes('"patchLayer"'))).toHaveLength(
      1,
    );
  });
});
