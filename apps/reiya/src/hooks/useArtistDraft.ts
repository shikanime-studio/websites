import type { OwnMerchType } from "@shikanime-studio/reiya-sdk/own-merch";
import type { ArtistDraft } from "../lib/own-merch/written";
import { useAtomSet } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { Option } from "effect";
import { useState } from "react";
import { artistDraft, readArtistDraft } from "../lib/own-merch/written";
import { OwnMerchKeys, saveArtistAtom } from "../rpc/client";

/** Who an artist is while it is written, until it is kept. */
export function useArtistDraft(
  artist: OwnMerchType["artist"],
  onDone: () => void,
) {
  const user = useStudioUser();
  const [draft, setDraft] = useState(() =>
    artistDraft(artist, user?.name ?? ""),
  );
  const [isRefused, setIsRefused] = useState(false);
  const { change, isChanging } = useChange();
  const saveArtist = useAtomSet(saveArtistAtom, { mode: "promiseExit" });
  const send = async () => {
    const written = readArtistDraft(draft);
    if (Option.isNone(written)) return setIsRefused(true);
    const isDone = await change(
      () =>
        saveArtist({ payload: written.value, reactivityKeys: OwnMerchKeys }),
      (never: never) => never,
    );
    if (isDone) onDone();
  };
  const isNameless = draft.name.trim() === "";
  return {
    draft,
    write: (part: Partial<ArtistDraft>) =>
      setDraft((before) => ({ ...before, ...part })),
    isWrong: {
      name: isRefused && isNameless,
      links:
        isRefused &&
        Option.isNone(readArtistDraft({ ...draft, name: "x", about: "" })),
    },
    isSaving: isChanging,
    save: () => void send(),
  };
}
