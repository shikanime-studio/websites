import type { PlaceType } from "../../lib/place/place";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { placeOf } from "../../lib/sortie/request";
import { Client } from "../../rpc/client";
import { Panel } from "../pages/Panel";
import { PlaceField } from "./PlaceField";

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
  const toast = useToast();
  const router = useRouter();
  const savePlace = useAtomSet(Client.mutation("setPlace"), {
    mode: "promiseExit",
  });
  const [place, setPlace] = useState(initial);
  const [isSaving, setIsSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setIsSaving(true);
    const exit = await savePlace({
      payload: { token, ...placeOf(place) },
      reactivityKeys: ["sorties"],
    });
    if (Exit.isFailure(exit)) {
      setIsSaving(false);
      toast({ body: t("plan.failed"), type: "error" });
      return;
    }
    // The page around has the place from its loader.
    await router.invalidate();
    onDone();
  }

  return (
    <Panel label={t("place.label")}>
      <form className="flex flex-col gap-4" onSubmit={save}>
        <PlaceField onChange={setPlace} value={place} />
        <div className="flex flex-wrap gap-2">
          <Button
            isLoading={isSaving}
            label={t("place.save")}
            type="submit"
            variant="primary"
          />
          <Button label={t("place.cancel")} onClick={onDone} variant="ghost" />
        </div>
      </form>
    </Panel>
  );
}
