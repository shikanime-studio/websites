import type { Say } from "../../i18n/messages";
import type { AssistantState } from "../../lib/assistant/assistant-atoms";
import {
  Banner,
  Button,
  SegmentedControl,
  SegmentedControlItem,
  Text,
  TextInput,
} from "@astryxdesign/core";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { readCode, showCode } from "@shikanime-studio/fade-mcp";
import { useState } from "react";
import { isMessageKey, useWords } from "../../i18n/messages";
import { moduleWords } from "../../i18n/module-words";
import {
  assistantCodeAtom,
  assistantStateAtom,
  isAssistantAllowedAtom,
  isAssistantEditingAtom,
} from "../../lib/assistant/assistant-atoms";
import { moduleOfTool } from "../../lib/assistant/module-tools";

/** What the user knows a tool by: its own name, or that of its module. */
function toolWord(name: string, t: Say): string {
  const module = moduleOfTool(name);
  if (module) return moduleWords(t).label(module);
  const key = `assistant.tool.${name}`;
  return isMessageKey(key) ? t(key) : name;
}

function statusOf({ connected, last }: AssistantState, t: Say): string {
  if (connected.size === 0) return t("assistant.waiting");
  if (!last) return t("assistant.isConnected");
  return t("assistant.last", { name: last.by, tool: toolWord(last.tool, t) });
}

/** What the user reads and does before an assistant sees anything. */
export function AssistantSettings() {
  const t = useWords();
  const [code, setCode] = useAtom(assistantCodeAtom);
  const [isAllowed, setIsAllowed] = useAtom(isAssistantAllowedAtom);
  const [canEdit, setCanEdit] = useAtom(isAssistantEditingAtom);
  const state = useAtomValue(assistantStateAtom);
  const [text, setText] = useState(() => code && showCode(code));
  const read = readCode(text);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!read) return;
        setCode(read);
        setIsAllowed(true);
      }}
    >
      <p className="text-secondary text-xs opacity-80">{t("assistant.why")}</p>
      <SegmentedControl
        label={t("assistant.may")}
        layout="fill"
        value={canEdit ? "edit" : "look"}
        onChange={(value) => setCanEdit(value === "edit")}
      >
        <SegmentedControlItem label={t("assistant.look")} value="look" />
        <SegmentedControlItem label={t("assistant.edit")} value="edit" />
      </SegmentedControl>
      {isAllowed ? (
        <div className="flex items-center justify-between gap-4">
          <Text role="status">{statusOf(state, t)}</Text>
          {/* Without keys "Connect" takes over this button while it is being
              pressed, and the same press connects again. */}
          <Button
            key="stop"
            label={t("assistant.stop")}
            onClick={() => setIsAllowed(false)}
            size="sm"
            variant="secondary"
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <TextInput
            description={t("assistant.codeHint")}
            label={t("assistant.code")}
            onChange={setText}
            value={text}
          />
          <Button
            key="connect"
            isDisabled={!read}
            label={t("assistant.connect")}
            size="sm"
            type="submit"
            variant="secondary"
          />
        </div>
      )}
      {state.problem && (
        <Banner status="warning" title={t(`assistant.${state.problem}`)} />
      )}
    </form>
  );
}
