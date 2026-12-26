import type { AssistantState } from "../lib/assistant-atoms";
import {
  Banner,
  Button,
  SegmentedControl,
  SegmentedControlItem,
  Text,
  TextInput,
} from "@astryxdesign/core";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { readCode, showCode, tools } from "@shikanime-studio/fade-mcp";
import { useState } from "react";
import {
  assistantCodeAtom,
  assistantStateAtom,
  isAssistantAllowedAtom,
  isAssistantEditingAtom,
} from "../lib/assistant-atoms";

const Problems: Record<NonNullable<AssistantState["problem"]>, string> = {
  wrongCode: "The assistant has another code. Stop, and enter the new one.",
  otherVersion: "The assistant's program and Fade are of different versions.",
  replaced: "Another tab of Fade is connected now.",
};

function statusOf({ connected, last }: AssistantState): string {
  if (connected.size === 0) return "Waiting for the assistant's program";
  if (!last) return "Connected";
  const tool = Object.entries(tools).find(([name]) => name === last.tool);
  return `Connected. ${last.by}: ${tool?.[1].title ?? last.tool}`;
}

/** What the user reads and does before an assistant sees anything. */
export function AssistantSettings() {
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
      <p className="text-secondary text-xs opacity-80">
        Let an assistant such as Claude at the photos of the open folder. The
        previews it asks for, file names and camera details go to the company
        that runs the assistant. Each of its edits is a version that you can
        undo, and it can&apos;t save a file without asking you.
      </p>
      <SegmentedControl
        label="What the assistant may do"
        layout="fill"
        value={canEdit ? "edit" : "look"}
        onChange={(value) => setCanEdit(value === "edit")}
      >
        <SegmentedControlItem label="Look only" value="look" />
        <SegmentedControlItem label="Look and edit" value="edit" />
      </SegmentedControl>
      {isAllowed ? (
        <div className="flex items-center justify-between gap-4">
          <Text role="status">{statusOf(state)}</Text>
          {/* Without keys "Connect" takes over this button while it is being
              pressed, and the same press connects again. */}
          <Button
            key="stop"
            label="Stop"
            onClick={() => setIsAllowed(false)}
            size="sm"
            variant="secondary"
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <TextInput
            description="Ask the assistant to look at your photos, and it shows the code."
            label="Code from the assistant"
            onChange={setText}
            value={text}
          />
          <Button
            key="connect"
            isDisabled={!read}
            label="Connect"
            size="sm"
            type="submit"
            variant="secondary"
          />
        </div>
      )}
      {state.problem && (
        <Banner status="warning" title={Problems[state.problem]} />
      )}
    </form>
  );
}
