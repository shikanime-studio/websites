import type { PlaceType } from "@shikanime-studio/foundation/places/place";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useFormDraft } from "../../hooks/useFormDraft";
import { useSettle } from "../../hooks/useSettle";
import { useWords } from "../../i18n/messages";
import { formDrafts } from "../../lib/draft";
import { placeOf } from "../../lib/sortie/request";
import { Client } from "../../rpc/client";
import { SaveOrCancel } from "../page/SaveOrCancel";
import { PlaceField } from "./PlaceField";

/** Keeps the place, and says whether that went well. */
function useSavePlace(token: string) {
  const router = useRouter();
  const savePlace = useAtomSet(Client.mutation("setPlace"), {
    mode: "promiseExit",
  });
  const { isBusy, settle } = useSettle();
  const save = async (place: PlaceType | null): Promise<boolean> => {
    const saved = savePlace({
      payload: { token, ...placeOf(place) },
      reactivityKeys: ["sorties"],
    }).then(async (exit) => {
      // The page around has the place from its loader.
      if (Exit.isSuccess(exit)) await router.invalidate();
      return exit;
    });
    return Exit.isSuccess(await settle(saved));
  };
  return { isSaving: isBusy, save };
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
  const onlineOnly = useOnlineOnly();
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
        {...onlineOnly}
      />
    </form>
  );
}
