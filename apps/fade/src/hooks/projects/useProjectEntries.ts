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

/**
 * All projects of a person. Those of this device do not wait for the others,
 * and are there without an account or a network.
 */
export function useProjectEntries(): AsyncResult.AsyncResult<
  readonly ProjectEntry[],
  Failure
> {
  const user = useStudioUser();
  const online = useAtomValue(user ? onlineProjectsAtom : noneAtom);
  const known = online ? AsyncResult.getOrElse(online, () => []) : [];
  return AsyncResult.map(useAtomValue(projectsAtom), (here) =>
    entriesOf(here, known),
  );
}
