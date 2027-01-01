import type { Tool } from "@shikanime-studio/harness";
import type { ToolName } from "@shikanime-studio/mcp/fade";
import type { Ability } from "../assistant/assistant-tools";
import { tools } from "@shikanime-studio/mcp/fade";
import commands from "@shikanime-studio/mcp/fade-commands";
import { inputSchemaOf } from "@shikanime-studio/mcp/input-schema";
import { Record, Struct } from "effect";

/**
 * What a model is told of Fade's tools. Large, so it is only loaded for a model
 * that gets them all.
 */

type Told = Omit<Tool.Description, "name">;

const isOwn = (id: string): id is ToolName => Object.hasOwn(tools, id);

const ownWords = (id: ToolName): Told => {
  const tool = tools[id];
  const { properties = {}, ...schema } = {
    properties: undefined,
    // The commands are long, and told once: the others say "as edit_photo".
    ...inputSchemaOf(tool, id === "edit_photo" ? { commands } : {}),
  };
  return {
    description: tool.description,
    // Fade knows which version the model goes on from.
    inputSchema: { ...schema, properties: Struct.omit(properties, ["base"]) },
  };
};

/** What to tell of an ability, or nothing for one that says nothing of itself. */
export const wordsOf = ({ id, told }: Ability): Told | undefined => {
  if (isOwn(id)) return ownWords(id);
  return (
    told && {
      description: told.description,
      inputSchema: Record.map(told.inputSchema, (value) => value),
    }
  );
};
