import type { CharacterEntry } from "../../lib/cast";
import type { SortieDetail } from "../../lib/types";
import type { CastDraft } from "./CastEditor";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Exit } from "effect";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { Client } from "../../rpc/client";
import { CastEditor } from "./CastEditor";
import { CharacterPicker } from "./CharacterPicker";

/** What a shoot is of and who is on it, for who owns it, once it exists. */
export function ShootEditor({
  sortie,
  onDone,
}: {
  sortie: Pick<SortieDetail, "id" | "characters" | "cast">;
  onDone: () => void;
}) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  const saveShoot = useAtomSet(Client.mutation("setShoot"), {
    mode: "promiseExit",
  });
  const [characters, setCharacters] = useState<CharacterEntry[]>(() =>
    sortie.characters.map(({ name, series }) => ({
      name,
      series: series ?? "",
    })),
  );
  const [cast, setCast] = useState<CastDraft[]>(() =>
    sortie.cast
      .filter(({ hasAccount }) => !hasAccount)
      .map(({ id, role, name }) => ({ id: String(id), role, name })),
  );
  const [isSaving, setIsSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setIsSaving(true);
    const exit = await saveShoot({
      payload: {
        sortieId: sortie.id,
        characters,
        cast: cast.map(({ role, name }) => ({ role, name })),
      },
      reactivityKeys: [{ sortie: [String(sortie.id)] }, "sorties"],
    });
    setIsSaving(false);
    if (Exit.isFailure(exit)) {
      toast({ body: why(exit.cause), type: "error" });
      return;
    }
    onDone();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={save}>
      <CharacterPicker onChange={setCharacters} value={characters} />
      <CastEditor onChange={setCast} value={cast} />
      <div className="flex flex-wrap gap-2">
        <Button
          isLoading={isSaving}
          label={t("cast.save")}
          type="submit"
          variant="primary"
          {...onlineOnly}
        />
        <Button label={t("place.cancel")} onClick={onDone} variant="ghost" />
      </div>
    </form>
  );
}
