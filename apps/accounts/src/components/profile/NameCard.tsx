import type { Saving } from "../../lib/saving";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { authClient, session as studio } from "../../lib/auth-client";
import { nameDraftAtom } from "../../lib/draft";
import { SaveRow } from "./SaveRow";

/** The name that every app shows, with what is typed kept until it is saved. */
export function NameCard() {
  const t = useWords();
  const userName = useAtomSuspense(studio.sessionAtom).value?.user?.name ?? "";
  const failure = useFailure();
  const refreshSession = useAtomRefresh(studio.sessionAtom);
  const [draft, setDraft] = useAtom(nameDraftAtom);
  // What was just saved, until it has been read back.
  const [sent, setSent] = useState<string | null>(null);
  const [saving, setSaving] = useState<Saving>({ _tag: "idle" });
  const name = draft ?? sent ?? userName;
  const isChanged = name.trim() !== "" && name !== userName;

  const save = async () => {
    if (!isChanged) return;
    setSaving({ _tag: "saving" });
    const exit = await Effect.runPromiseExit(
      askAuth(() => authClient.updateUser({ name: name.trim() })),
    );
    if (Exit.isFailure(exit)) {
      setSaving({ _tag: "failed", why: failure(exit.cause, nothingOwn) });
      return;
    }
    setSent(name.trim());
    setDraft(null);
    refreshSession();
    setSaving({ _tag: "saved" });
  };

  return (
    <Card padding={5}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <Text weight="semibold">{t("overview.name")}</Text>
          <Text size="sm" color="secondary">
            {t("profile.nameHint")}
          </Text>
        </div>
        <TextInput
          label={t("profile.displayName")}
          value={name}
          onChange={setDraft}
          onEnter={save}
        />
        <SaveRow
          canSave={isChanged}
          label={t("profile.saveName")}
          onSave={save}
          saving={saving}
        />
      </div>
    </Card>
  );
}
