import { AssistantSettings } from "@shikanime-studio/foundation/assistant/settings";
import { isMessageKey, useWords } from "../../i18n/messages";
import { moduleWords } from "../../i18n/module-words";
import { moduleOfTool } from "../../lib/assistant/module-tools";
import { ACCOUNTS_SITE, SITE } from "../../lib/config";

/** Every app's settings for assistants, with the names of Fade's own tools. */
export function OwnAssistantSettings() {
  const t = useWords();
  return (
    <AssistantSettings
      accountsSite={ACCOUNTS_SITE}
      site={SITE}
      nameOfTool={(tool) => {
        const module = moduleOfTool(tool);
        if (module) return moduleWords(t).label(module);
        const key = `assistant.tool.${tool}`;
        return isMessageKey(key) ? t(key) : tool;
      }}
    />
  );
}
