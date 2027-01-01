import type { StudioWord } from "@shikanime-studio/design/i18n";
import type { AssistantState } from "../../assistant/assistant-state";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import { readCode, showCode } from "@shikanime-studio/mcp";
import { useState } from "react";
import {
  assistantCodeAtom,
  assistantStateAtom,
  isAssistantAllowedAtom,
  isAssistantEditingAtom,
} from "../../assistant/assistant-state";
import { AssistantAddress } from "./AssistantAddress";
import { AssistantReach } from "./AssistantReach";

/** What the user knows a tool by, in their language. */
export type NameOfTool = (tool: string) => string;

const problems = {
  wrongCode: "assistantWrongCode",
  otherVersion: "assistantOtherVersion",
  replaced: "assistantReplaced",
} as const satisfies Record<NonNullable<AssistantState["problem"]>, StudioWord>;

function useStatus(nameOfTool: NameOfTool): string {
  const words = useStudioWords();
  const { connected, last } = useAtomValue(assistantStateAtom);
  // The room is for those elsewhere, and has its own line.
  if ([...connected].every((way) => way === "room")) {
    return words.assistantWaiting;
  }
  if (!last) return words.assistantIsConnected;
  return words.assistantLast
    .replace("{name}", () => last.by)
    .replace("{tool}", () => nameOfTool(last.tool));
}

/** What the user reads and does before an assistant sees anything. */
export function AssistantSettings({
  site,
  nameOfTool,
  isLookOnly = false,
}: {
  /** Where the app is. */
  site: string;
  nameOfTool: NameOfTool;
  /** Whether the app has nothing that an assistant could change. */
  isLookOnly?: boolean;
}) {
  const isAllowed = useAtomValue(isAssistantAllowedAtom);
  const { problem } = useAtomValue(assistantStateAtom);
  const words = useStudioWords();
  return (
    <>
      <StudioSettingsRows>
        <AssistantAddress site={site} />
        <AssistantReach nameOfTool={nameOfTool} />
        {!isLookOnly && <MayEdit />}
        {isAllowed ? <Allowed nameOfTool={nameOfTool} /> : <EnterCode />}
      </StudioSettingsRows>
      {problem && <Banner status="warning" title={words[problems[problem]]} />}
    </>
  );
}

function MayEdit() {
  const words = useStudioWords();
  const [canEdit, setCanEdit] = useAtom(isAssistantEditingAtom);
  return (
    <StudioSetting name={words.assistantMay}>
      <SegmentedControl
        label={words.assistantMay}
        value={canEdit ? "edit" : "look"}
        onChange={(value) => setCanEdit(value === "edit")}
      >
        <SegmentedControlItem label={words.assistantLook} value="look" />
        <SegmentedControlItem label={words.assistantEdit} value="edit" />
      </SegmentedControl>
    </StudioSetting>
  );
}

function Allowed({ nameOfTool }: { nameOfTool: NameOfTool }) {
  const words = useStudioWords();
  const setIsAllowed = useAtomSet(isAssistantAllowedAtom);
  const status = useStatus(nameOfTool);
  return (
    <StudioSetting
      hint={<span role="status">{status}</span>}
      name={words.assistant}
    >
      <Button
        label={words.assistantStop}
        onClick={() => setIsAllowed(false)}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}

function EnterCode() {
  const words = useStudioWords();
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
      <StudioSetting hint={words.assistantCodeHint} name={words.assistantCode}>
        <TextInput
          isLabelHidden
          label={words.assistantCode}
          onChange={setText}
          value={text}
        />
        <Button
          isDisabled={!read}
          label={words.assistantConnect}
          size="sm"
          type="submit"
          variant="secondary"
        />
      </StudioSetting>
    </form>
  );
}
