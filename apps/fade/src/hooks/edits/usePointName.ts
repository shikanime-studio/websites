import { useAtom, useAtomSet } from "@effect/atom-react";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { renamedPointAtom } from "../../lib/edits/step-atoms";

/** What a point or a wheel is called, and typing something else. */
export function usePointName(module: string, param: string) {
  const dispatch = useAtomSet(editActionAtom);
  const [renamed, setRenamed] = useAtom(renamedPointAtom);
  return {
    isEditing: renamed?.module === module && renamed.param === param,
    setIsEditing: (isEditing: boolean) =>
      setRenamed(isEditing ? { module, param } : null),
    rename: (name: string) =>
      dispatch({ _tag: "namePoint", module, param, name: name.trim() }),
  };
}
