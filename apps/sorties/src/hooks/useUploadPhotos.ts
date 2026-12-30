import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh } from "@effect/atom-react";
import { Cause, Effect, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { sortieAtom, sortiesAtom } from "../lib/atoms";
import { NoRoomForPhoto } from "../lib/sortie/photo-room";
import { uploadSortiePhoto } from "../rpc/client";
import { ApiError } from "../rpc/contract";

/** Sends photos one after the other. The first that fails stops the rest. */
export function useUploadPhotos(sortieId: string) {
  const t = useWords();
  const toast = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const refreshSortie = useAtomRefresh(sortieAtom(String(sortieId)));
  const refreshSorties = useAtomRefresh(sortiesAtom);

  async function upload(input: File | File[] | null) {
    const files = [input ?? []].flat();
    if (files.length === 0) return;
    setIsUploading(true);
    const exit = await Effect.runPromiseExit(
      Effect.forEach(files, (file) => uploadSortiePhoto(sortieId, file), {
        discard: true,
      }),
    );
    setIsUploading(false);
    // Those before the one that failed are there.
    refreshSortie();
    refreshSorties();
    if (Exit.isSuccess(exit)) {
      toast({ body: t("detail.uploaded"), type: "info" });
      return;
    }
    const error = Cause.squash(exit.cause);
    if (error instanceof NoRoomForPhoto) {
      toast({ body: t(`detail.noRoom.${error.room}`), type: "error" });
      return;
    }
    const reason = error instanceof ApiError ? error.message : "";
    toast({ body: reason || t("detail.uploadFailed"), type: "error" });
  }

  return { isUploading, upload };
}
