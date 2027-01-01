import type { NameOfTool } from "./AssistantSettings";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import {
  assistantStateAtom,
  isAssistantReachingAtom,
} from "../../assistant/assistant-state";

/** Whether assistants elsewhere can ask, and what one asked last. */
export function AssistantReach({ nameOfTool }: { nameOfTool: NameOfTool }) {
  const words = useStudioWords();
  const [isOn, setIsOn] = useAtom(isAssistantReachingAtom);
  return (
    <StudioSetting
      hint={<ReachStatus isOn={isOn} nameOfTool={nameOfTool} />}
      name={words.assistantReach}
    >
      <Switch
        isLabelHidden
        label={words.assistantReach}
        onChange={setIsOn}
        value={isOn}
      />
    </StudioSetting>
  );
}

function ReachStatus({
  isOn,
  nameOfTool,
}: {
  isOn: boolean;
  nameOfTool: NameOfTool;
}) {
  const words = useStudioWords();
  const { connected, last } = useAtomValue(assistantStateAtom);
  const status = () => {
    if (!isOn) return words.assistantReachOff;
    if (!connected.has("room")) return words.assistantReaching;
    if (!last) return words.assistantReachable;
    return words.assistantLast
      .replace("{name}", () => last.by)
      .replace("{tool}", () => nameOfTool(last.tool));
  };
  return <span role="status">{status()}</span>;
}
