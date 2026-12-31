import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSuspense } from "@effect/atom-react";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useSavedDraft } from "../../hooks/useSavedDraft";
import { useWords } from "../../i18n/messages";
import { authClient, session as studio } from "../../lib/auth-client";
import { nameDraftAtom } from "../../lib/draft";
import { FieldCard } from "./FieldCard";
import { SaveRow } from "./SaveRow";

const saveName = (name: string) =>
  askAuth(() => authClient.updateUser({ name }));

/** The name that every app shows, with what is typed kept until it is saved. */
export function NameCard() {
  const t = useWords();
  const known = useAtomSuspense(studio.sessionAtom).value?.user?.name ?? "";
  const { current, draft, save, saving, setDraft } = useSavedDraft({
    draftAtom: nameDraftAtom,
    known,
  });
  const typed = draft ?? current;
  const name = typed.trim();
  const isChanged = name !== "" && typed !== known;

  const saveTyped = async () => {
    if (isChanged) await save(name, saveName(name), nothingOwn);
  };

  return (
    <FieldCard title={t("overview.name")} hint={t("profile.nameHint")}>
      <TextInput
        label={t("profile.displayName")}
        value={typed}
        onChange={setDraft}
        onEnter={saveTyped}
      />
      <SaveRow
        canSave={isChanged}
        label={t("profile.saveName")}
        onSave={saveTyped}
        saving={saving}
      />
    </FieldCard>
  );
}
