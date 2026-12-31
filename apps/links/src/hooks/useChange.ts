import type { Common } from "@shikanime-studio/foundation/failure";
import { useToast } from "@astryxdesign/core/Toast";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Exit } from "effect";
import { useState } from "react";

/** Runs one change at a time, and says why when it did not work. */
export function useChange() {
  const toast = useToast();
  const failure = useFailure();
  const [isChanging, setIsChanging] = useState(false);
  const change = async <E>(
    run: () => Promise<Exit.Exit<unknown, E | Common>>,
    /** The words for each error that only this change has. */
    own: (error: E) => string,
  ): Promise<boolean> => {
    setIsChanging(true);
    const exit = await run();
    setIsChanging(false);
    if (Exit.isSuccess(exit)) return true;
    toast({ body: failure(exit.cause, own), type: "error" });
    return false;
  };
  return { change, isChanging };
}
