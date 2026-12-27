import type { LocationValue } from "./LocationField";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { flagsAtom } from "../../lib/atoms";
import { isUnpicked, placeOf } from "../../lib/sortie/request";
import { Client } from "../../rpc/client";
import { Panel } from "../Panel";
import { LocationField } from "./LocationField";

/** Where it happens, for who runs it: most sorties begin without a place. */
export function PlaceEditor({
  token,
  initial,
  onDone,
}: {
  token: string;
  initial: LocationValue;
  onDone: () => void;
}) {
  const t = useWords();
  const toast = useToast();
  const router = useRouter();
  const flags = getOrElse(useAtomValue(flagsAtom), () => null);
  const setPlace = useAtomSet(Client.mutation("setPlace"), {
    mode: "promiseExit",
  });
  const [location, setLocation] = useState(initial);
  const [isSaving, setIsSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (isUnpicked(location)) {
      toast({ body: t("form.pickPlace"), type: "error" });
      return;
    }
    setIsSaving(true);
    const exit = await setPlace({
      payload: { token, ...placeOf(location) },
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
        <LocationField
          // eslint-disable-next-line dot-notation -- index signature access required by TS4111
          interactivePin={flags?.["placePin"] ?? true}
          onChange={setLocation}
          value={location}
        />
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
