import type { Say } from "../../i18n/messages";
import type { AssistantState } from "../../lib/assistant/assistant-atoms";
import {
  Banner,
  Button,
  SegmentedControl,
  SegmentedControlItem,
  TextInput,
} from "@astryxdesign/core";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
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
  const isAllowed = useAtomValue(isAssistantAllowedAtom);
  const { problem } = useAtomValue(assistantStateAtom);
  const t = useWords();
  return (
    <>
      <StudioSettingsRows>
        <MayEdit />
        {isAllowed ? <Allowed /> : <EnterCode />}
      </StudioSettingsRows>
      {problem && <Banner status="warning" title={t(`assistant.${problem}`)} />}
    </>
  );
}

function MayEdit() {
  const t = useWords();
  const [canEdit, setCanEdit] = useAtom(isAssistantEditingAtom);
  return (
    <StudioSetting name={t("assistant.may")}>
      <SegmentedControl
        label={t("assistant.may")}
        value={canEdit ? "edit" : "look"}
        onChange={(value) => setCanEdit(value === "edit")}
      >
        <SegmentedControlItem label={t("assistant.look")} value="look" />
        <SegmentedControlItem label={t("assistant.edit")} value="edit" />
      </SegmentedControl>
    </StudioSetting>
  );
}

function Allowed() {
  const t = useWords();
  const setIsAllowed = useAtomSet(isAssistantAllowedAtom);
  const state = useAtomValue(assistantStateAtom);
  return (
    <StudioSetting
      hint={<span role="status">{statusOf(state, t)}</span>}
      name={t("assistant")}
    >
      <Button
        label={t("assistant.stop")}
        onClick={() => setIsAllowed(false)}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}

function EnterCode() {
  const t = useWords();
  const [code, setCode] = useAtom(assistantCodeAtom);
  const setIsAllowed = useAtomSet(isAssistantAllowedAtom);
  const [text, setText] = useState(() => code && showCode(code));
  const read = readCode(text);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!read) return;
        setCode(read);
        setIsAllowed(true);
      }}
    >
      <StudioSetting hint={t("assistant.codeHint")} name={t("assistant.code")}>
        <TextInput
          isLabelHidden
          label={t("assistant.code")}
          onChange={setText}
          value={text}
        />
        <Button
          isDisabled={!read}
          label={t("assistant.connect")}
          size="sm"
          type="submit"
          variant="secondary"
        />
      </StudioSetting>
    </form>
  );
}
