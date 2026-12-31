import type { PlaceType } from "../../lib/place/place";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useState } from "react";
import { useFormDraft } from "../../hooks/useFormDraft";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { formDrafts } from "../../lib/draft";
import { placeOf } from "../../lib/sortie/request";
import { Client } from "../../rpc/client";
import { SaveOrCancel } from "../page/SaveOrCancel";
import { PlaceField } from "./PlaceField";

/** Keeps the place, and says whether that went well. */
function useSavePlace(token: string) {
  const why = useWhy();
  const toast = useToast();
  const router = useRouter();
  const savePlace = useAtomSet(Client.mutation("setPlace"), {
    mode: "promiseExit",
  });
  const [isSaving, setIsSaving] = useState(false);
  const save = async (place: PlaceType | null): Promise<boolean> => {
    setIsSaving(true);
    const exit = await savePlace({
      payload: { token, ...placeOf(place) },
      reactivityKeys: ["sorties"],
    });
    if (Exit.isFailure(exit)) {
      setIsSaving(false);
      toast({ body: why(exit.cause), type: "error" });
      return false;
    }
    // The page around has the place from its loader.
    await router.invalidate();
    return true;
  };
  return { isSaving, save };
}

/** Where it happens, for who runs it: most sorties begin without a place. */
export function PlaceEditor({
  token,
  initial,
  onDone,
}: {
  token: string;
  initial: PlaceType | null;
  onDone: () => void;
}) {
  const t = useWords();
  const { isSaving, save } = useSavePlace(token);
  const {
    value: place,
    change,
    forget,
  } = useFormDraft(formDrafts.place(token), initial);
  const close = () => {
    forget();
    onDone();
  };
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await save(place)) close();
      }}
    >
      <PlaceField
        onChange={(next) => {
          change(() => next);
        }}
        value={place}
      />
      <SaveOrCancel
        isSaving={isSaving}
        label={t("place.save")}
        onCancel={close}
      />
    </form>
  );
}
