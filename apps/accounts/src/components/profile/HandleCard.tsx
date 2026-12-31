import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSuspense } from "@effect/atom-react";
import { NewHandleSchema } from "@shikanime-studio/accounts-sdk/handle";
import { askAuth } from "@shikanime-studio/foundation/failure";
import { Effect, Match, Option, Schema } from "effect";
import { useSavedDraft } from "../../hooks/useSavedDraft";
import { useWords } from "../../i18n/messages";
import { authClient, session as studio } from "../../lib/auth-client";
import { handleDraftAtom } from "../../lib/draft";
import { FieldCard } from "./FieldCard";
import { SaveRow } from "./SaveRow";

const AT_PREFIX = /^\s*@/;
const SAMPLE = "shikanime";
const TAKEN = "USERNAME_IS_ALREADY_TAKEN";

const decodeHandle = Schema.decodeUnknownOption(NewHandleSchema);

/** The handle that someone typed, with or without its "@", if it is one. */
const readHandle = (typed: string) =>
  Option.getOrNull(decodeHandle(typed.replace(AT_PREFIX, "")));

/** Someone else has it. */
class HandleTaken extends Schema.TaggedError<HandleTaken>()(
  "HandleTaken",
  {},
) {}

const saveHandle = (username: string) =>
  askAuth(() => authClient.updateUser({ username })).pipe(
    Effect.catchTag("AuthRefused", (refusal) =>
      Effect.fail(refusal.code === TAKEN ? new HandleTaken() : refusal),
    ),
  );

/** The one handle that someone has in every app, theirs until they change it. */
export function HandleCard() {
  const t = useWords();
  const known = useAtomSuspense(studio.sessionAtom).value?.user?.username ?? "";
  const { current, draft, forgetSaving, save, saving, setDraft } =
    useSavedDraft({ draftAtom: handleDraftAtom, known });
  const typed = draft ?? current;
  const handle = readHandle(typed);
  const isChanged = draft !== null && handle !== current;

  const change = (next: string) => {
    forgetSaving();
    setDraft(next);
  };
  const saveTyped = async () => {
    if (handle === null || !isChanged) return;
    const words = Match.typeTags<HandleTaken, string>()({
      HandleTaken: () => t("profile.handleTaken"),
    });
    await save(handle, saveHandle(handle), words);
  };

  return (
    <FieldCard title={t("profile.handle")} hint={t("profile.handleHint")}>
      <TextInput
        description={t("profile.handleRule")}
        label={t("profile.handle")}
        onChange={change}
        onEnter={saveTyped}
        placeholder={SAMPLE}
        {...(draft && handle === null
          ? { status: { type: "error", message: t("profile.handleRefused") } }
          : {})}
        value={typed}
      />
      {current && isChanged ? (
        <Text size="sm" color="secondary">
          {t("profile.handleChange")}
        </Text>
      ) : null}
      <SaveRow
        canSave={handle !== null && isChanged}
        label={t("profile.saveHandle")}
        onSave={saveTyped}
        saving={saving}
      />
    </FieldCard>
  );
}
