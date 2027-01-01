import type { StudioWord } from "@shikanime-studio/design/i18n";
import type { AssistantState } from "../../assistant/assistant-state";
import type { NameOfTool } from "./AssistantSettings";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { programHash } from "@shikanime-studio/mcp";
import { useEffect } from "react";
import {
  assistantReachAtom,
  assistantStateAtom,
} from "../../assistant/assistant-state";
import { localAccessAtom } from "../../assistant/local-key";

/** Which way assistants reach the app now, and where to take that back. */
export function AssistantReach({
  accountsSite,
  nameOfTool,
}: {
  accountsSite: string;
  nameOfTool: NameOfTool;
}) {
  const words = useStudioWords();
  useLooking();
  // Without an account, nothing tells an assistant of theirs from any other.
  const isSignedOut =
    useAtomValue(localAccessAtom(accountsSite))?._tag === "SignedOut";
  const status = useStatus(nameOfTool);
  return (
    <StudioSetting
      hint={
        <span role="status">{isSignedOut ? words.signInFirst : status}</span>
      }
      name={words.assistantReach}
    >
      <StudioLeavingButton
        href={`${accountsSite}/settings/security`}
        isDisabled={isSignedOut}
        label={words.assistantManage}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}

/** Who comes here has an assistant, or wants one, so it is looked for. */
function useLooking() {
  const setReach = useAtomSet(assistantReachAtom);
  useEffect(() => {
    const isSent = location.hash === programHash;
    setReach((reach) =>
      isSent || reach === "computer" ? "computer" : "online",
    );
  }, [setReach]);
}

/** What is said while no assistant has asked for anything. */
function quietWord({ connected }: AssistantState): StudioWord {
  if ([...connected].some((way) => way !== "room")) return "assistantHere";
  return connected.has("room") ? "assistantReachable" : "assistantReaching";
}

function useStatus(nameOfTool: NameOfTool): string {
  const words = useStudioWords();
  const state = useAtomValue(assistantStateAtom);
  const { connected, last } = state;
  // One whose connection is gone is not there any more.
  if (!last || !connected.has(last.way)) return words[quietWord(state)];
  const said =
    last.way === "room" ? words.assistantLastOnline : words.assistantLastHere;
  return said
    .replace("{name}", () => last.by)
    .replace("{tool}", () => nameOfTool(last.tool));
}
