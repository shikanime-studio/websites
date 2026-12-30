import type { Release } from "../../lib/releases/releases";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useWords } from "../../i18n/messages";
import { renameReleaseAtom } from "../../lib/releases/release-atoms";
import { useWhy } from "../useWhy";

/** Gives a release a name beside its number, and says so when it can't. */
export function useRenameRelease(release: Release) {
  const t = useWords();
  const why = useWhy();
  const [{ waiting: isRenaming }, run] = useAtom(renameReleaseAtom, {
    mode: "promiseExit",
  });
  const toast = useToast();
  const rename = async (name: string) => {
    const exit = await run({ release, name });
    if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
      toast({
        body: why(exit.cause, t("release.renameFailed")),
        type: "error",
      });
    }
  };
  return { rename, isRenaming };
}
