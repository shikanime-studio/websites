import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { TooMany } from "@shikanime-studio/app/access/projects";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { SharedFolders } from "../../lib/delivery/folder-atoms";
import { Client } from "../../rpc/client";
import { NotConnected } from "../../rpc/contract";

/** Makes a project whose folder keeps the files of a sortie. */
export function useMakeFolder(token: string) {
  const t = useWords();
  const toast = useToast();
  const [isMaking, setIsMaking] = useState(false);
  // What was allowed may have been taken back in Accounts since.
  const [isRefused, setIsRefused] = useState(false);
  const makeFolder = useAtomSet(Client.mutation("makeFolder"), {
    mode: "promiseExit",
  });

  async function make() {
    setIsMaking(true);
    const exit = await makeFolder({
      payload: { token },
      reactivityKeys: [{ folder: [token] }, SharedFolders],
    });
    setIsMaking(false);
    if (Exit.isSuccess(exit)) return;
    const error = Cause.squash(exit.cause);
    if (error instanceof NotConnected) setIsRefused(true);
    toast({
      body: t(
        error instanceof TooMany ? "folder.tooMany" : "folder.makeFailed",
      ),
      type: "error",
    });
  }

  return { isMaking, isRefused, make };
}
