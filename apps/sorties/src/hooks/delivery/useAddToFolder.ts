import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Cause, Exit, Predicate } from "effect";
import { useWords } from "../../i18n/messages";
import { folderAtoms } from "../../lib/delivery/folder-atoms";
import { Client } from "../../rpc/client";

/** Puts files in the folder of a project, and tells the others on the sortie. */
export function useAddToFolder(project: string, token: string) {
  const t = useWords();
  const toast = useToast();
  const atoms = folderAtoms(project);
  const adding = useAtomValue(atoms.adding);
  const put = useAtomSet(atoms.add, { mode: "promiseExit" });
  const tell = useAtomSet(Client.mutation("tellOfFiles"), {
    mode: "promiseExit",
  });

  async function add(input: File | File[] | null) {
    const files = [input ?? []].flat();
    if (files.length === 0) return;
    const exit = await put(files);
    if (Exit.isFailure(exit)) {
      const isFull = Predicate.isTagged(Cause.squash(exit.cause), "Full");
      toast({
        body: t(isFull ? "folder.full" : "files.failed"),
        type: "error",
      });
      return;
    }
    // The files are there, even if nobody could be told.
    await tell({ payload: { token }, reactivityKeys: ["sorties"] });
    toast({ body: t("files.sent"), type: "info" });
  }

  return { adding, add };
}
