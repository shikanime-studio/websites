import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { SharedFolders } from "../../lib/delivery/folder-atoms";
import { Client } from "../../rpc/client";

/** Forgets the folder of a sortie, whose project is gone. */
export function useDropFolder(token: string) {
  const t = useWords();
  const toast = useToast();
  const [isDropping, setIsDropping] = useState(false);
  const dropFolder = useAtomSet(Client.mutation("dropFolder"), {
    mode: "promiseExit",
  });

  async function drop() {
    setIsDropping(true);
    const exit = await dropFolder({
      payload: { token },
      reactivityKeys: [{ folder: [token] }, SharedFolders],
    });
    setIsDropping(false);
    if (Exit.isFailure(exit)) {
      toast({ body: t("folder.dropFailed"), type: "error" });
    }
  }

  return { isDropping, drop };
}
