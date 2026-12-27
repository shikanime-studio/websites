import type { Picked } from "../lib/project-atoms";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { Cause, Exit, Option } from "effect";
import { addToProjectAtom } from "../lib/project-atoms";

/** Adds what is picked to the open project, and says so when it can't. */
export function useAddPhotos() {
  const [adding, run] = useAtom(addToProjectAtom, { mode: "promiseExit" });
  const toast = useToast();
  const add = async (picked: Picked) => {
    const exit = await run(picked);
    if (Exit.isSuccess(exit) || Cause.hasInterruptsOnly(exit.cause)) return;
    const tag = Option.getOrUndefined(Cause.findErrorOption(exit.cause))?._tag;
    toast({
      body:
        tag === "Full"
          ? "This browser has no more room for copies of photos. Remove some first."
          : "The photos could not be added. Try again.",
      type: "error",
    });
  };
  return { add, isAdding: adding.waiting };
}
