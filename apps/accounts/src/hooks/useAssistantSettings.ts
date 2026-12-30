import type { AssistantOfApp } from "@shikanime-studio/foundation/settings";
import { tools } from "@shikanime-studio/mcp/accounts";
import { Schema, Struct } from "effect";
import { useWords } from "../i18n/messages";

const isTool = Schema.is(Schema.Literals(Struct.keys(tools)));

/** What the settings say of assistants in Accounts. */
export function useAssistantSettings(): AssistantOfApp {
  const t = useWords();
  return {
    isLookOnly: true,
    why: t("assistant.why"),
    nameOfTool: (tool) => (isTool(tool) ? t(`assistant.tool.${tool}`) : tool),
  };
}
