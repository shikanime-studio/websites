import type { ShownModule } from "../../hooks/plugins/useModules";
import type { Tried } from "../../lib/plugins/tried";
import type { ModulesAsked } from "./ModuleFrame";
import { subjectOf } from "../../lib/making/drafts";
import { searchOf } from "../../lib/workspace/workspaces";
import { ChangeEffect } from "../making/ChangeEffect";
import { ModuleUpkeep } from "./ModuleUpkeep";
import { TrySliders } from "./TrySliders";

interface WhatToDoProps {
  shown: ShownModule;
  asked: ModulesAsked;
  tried: Tried | undefined;
}

/** Its sliders to try, and the ways to change, update or remove it. */
export function WhatToDo({ shown, asked, tried }: WhatToDoProps) {
  const { module, stopped } = shown;
  // Nobody makes more of one that the studio stopped.
  const subject = stopped === undefined ? subjectOf(module) : undefined;
  return (
    <>
      {tried && (
        <TrySliders
          tool={module._tag === "tool" ? module : undefined}
          tried={tried}
        />
      )}
      {subject && (
        <ChangeEffect
          module={module.id}
          search={searchOf(asked.workspace)}
          subject={subject}
        />
      )}
      <ModuleUpkeep module={module} />
    </>
  );
}
