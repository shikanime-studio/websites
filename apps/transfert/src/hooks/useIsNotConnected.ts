import { useAtomValue } from "@effect/atom-react";
import { NotConnected } from "@shikanime-studio/vfs/drive";
import { Cause, Schema } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { projectsAtom } from "../lib/drive/drive-atoms";

const isNotConnected = Schema.is(NotConnected);

/** Whether someone has yet to let Transfert see their projects. */
export const useIsNotConnected = () => {
  const result = useAtomValue(projectsAtom);
  return (
    AsyncResult.isFailure(result) && isNotConnected(Cause.squash(result.cause))
  );
};
