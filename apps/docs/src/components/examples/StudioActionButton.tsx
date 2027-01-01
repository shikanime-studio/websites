import type { ActionState } from "@shikanime-studio/design";
import { StudioActionButton } from "@shikanime-studio/design";
import { useState } from "react";

/** Long enough to see the ring. */
const Takes = 1500;

function Saving({ ends, label }: { ends: ActionState; label: string }) {
  const [state, setState] = useState<ActionState>("rest");
  return (
    <StudioActionButton
      label={label}
      onClick={() => {
        setState("doing");
        setTimeout(() => setState(ends), Takes);
      }}
      state={state}
    />
  );
}

export default function Example() {
  return (
    <div className="flex flex-wrap gap-3">
      <Saving ends="done" label="Save the picture" />
      <Saving ends="failed" label="Save without a connection" />
    </div>
  );
}
