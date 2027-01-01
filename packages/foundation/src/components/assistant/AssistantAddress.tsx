import type { StudioWord } from "@shikanime-studio/design/i18n";
import type { Copying } from "../../copying";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { assistantAddress } from "@shikanime-studio/sdk/assistants";
import { isAssistantReachingAtom } from "../../assistant/assistant-state";
import { useCopy } from "../../use-copy";

const copyWords = {
  Rest: "assistantCopy",
  Copied: "assistantCopied",
  Refused: "assistantNotCopied",
} as const satisfies Record<Copying["_tag"], StudioWord>;

/** What an assistant needs to find the app from wherever it runs. */
export function AssistantAddress({ site }: { site: string }) {
  const words = useStudioWords();
  const { state, copy } = useCopy();
  const setReaching = useAtomSet(isAssistantReachingAtom);
  const address = assistantAddress(site);
  return (
    <StudioSetting
      below={
        <code className="bg-surface border-border block w-full border px-3 py-2 font-mono text-sm break-all">
          {address}
        </code>
      }
      hint={words.assistantAddressHint}
      name={words.assistantAddress}
    >
      <Button
        label={words[copyWords[state._tag]]}
        onClick={() => {
          copy(address);
          // Who takes the address along wants it to work.
          setReaching(true);
        }}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}
