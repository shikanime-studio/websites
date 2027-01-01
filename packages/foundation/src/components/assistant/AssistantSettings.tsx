import type { StudioWord } from "@shikanime-studio/design/i18n";
import type { AssistantState } from "../../assistant/assistant-state";
import { Banner } from "@astryxdesign/core/Banner";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import {
  assistantStateAtom,
  isAssistantEditingAtom,
} from "../../assistant/assistant-state";
import { AssistantAddress } from "./AssistantAddress";
import { AssistantReach } from "./AssistantReach";

/** What the user knows a tool by, in their language. */
export type NameOfTool = (tool: string) => string;

const problems = {
  otherPerson: "assistantOtherPerson",
  otherVersion: "assistantOtherVersion",
} as const satisfies Record<NonNullable<AssistantState["problem"]>, StudioWord>;

/** What the user reads and does before an assistant sees anything. */
export function AssistantSettings({
  accountsSite,
  site,
  nameOfTool,
  isLookOnly = false,
}: {
  accountsSite: string;
  /** Where the app is. */
  site: string;
  nameOfTool: NameOfTool;
  /** Whether the app has nothing that an assistant could change. */
  isLookOnly?: boolean;
}) {
  const { problem } = useAtomValue(assistantStateAtom);
  const words = useStudioWords();
  return (
    <>
      <StudioSettingsRows>
        <AssistantAddress site={site} />
        <AssistantReach accountsSite={accountsSite} nameOfTool={nameOfTool} />
        {!isLookOnly && <MayEdit />}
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
