import type { SortieDetail } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Exit } from "effect";
import { useState } from "react";
import { useFormDraft } from "../../hooks/useFormDraft";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { formDrafts } from "../../lib/draft";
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
  const { value, change, forget } = useFormDraft(
    formDrafts.cast(String(sortie.id)),
    {
      characters: sortie.characters.map(({ name, series }) => ({
        name,
        series: series ?? "",
      })),
      cast: sortie.cast
        .filter(({ hasAccount }) => !hasAccount)
        .map(({ id, role, name }) => ({ id: String(id), role, name })),
    },
  );
  const { characters, cast } = value;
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
    forget();
    onDone();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={save}>
      <CharacterPicker
        onChange={(next) => {
          change((now) => ({ ...now, characters: next }));
        }}
        value={characters}
      />
      <CastEditor
        onChange={(next) => {
          change((now) => ({ ...now, cast: next }));
        }}
        value={cast}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          isLoading={isSaving}
          label={t("cast.save")}
          type="submit"
          variant="primary"
          {...onlineOnly}
        />
        <Button
          label={t("place.cancel")}
          onClick={() => {
            forget();
            onDone();
          }}
          variant="ghost"
        />
      </div>
    </form>
  );
}
