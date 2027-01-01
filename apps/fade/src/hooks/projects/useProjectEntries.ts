import type { Failure } from "../../lib/failures";
import type { ProjectEntry } from "../../lib/projects/project-entries";
import { useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { projectsAtom } from "../../lib/projects/project-atoms";
import { entriesOf } from "../../lib/projects/project-entries";
import { onlineProjectsAtom } from "../../lib/sharing/sharing-atoms";

const noneAtom = make(null);

interface ProjectEntries {
  readonly entries: AsyncResult.AsyncResult<readonly ProjectEntry[], Failure>;
  /** Whether those of other devices may still come. */
  readonly isAsking: boolean;
}

/**
 * All projects of a person. Those of this device are there without the others,
 * without an account and without a network.
 */
export function useProjectEntries(): ProjectEntries {
  const user = useStudioUser();
  const online = useAtomValue(user ? onlineProjectsAtom : noneAtom);
  const known = online ? AsyncResult.getOrElse(online, () => []) : [];
  return {
    entries: AsyncResult.map(useAtomValue(projectsAtom), (here) =>
      entriesOf(here, known),
    ),
    isAsking:
      user === undefined || (online !== null && AsyncResult.isInitial(online)),
  };
}
