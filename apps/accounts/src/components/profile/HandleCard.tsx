import type { Saving } from "../../lib/saving";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { NewHandleSchema } from "@shikanime-studio/accounts-sdk/handle";
import { askAuth } from "@shikanime-studio/foundation/failure";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect, Exit, Match, Option, Schema } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { authClient, session as studio } from "../../lib/auth-client";
import { handleDraftAtom } from "../../lib/draft";
import { SaveRow } from "./SaveRow";

const AT_PREFIX = /^\s*@/;
const SAMPLE = "shikanime";
const TAKEN = "USERNAME_IS_ALREADY_TAKEN";

const readHandle = Schema.decodeUnknownOption(NewHandleSchema);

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
  const failure = useFailure();
  const refreshSession = useAtomRefresh(studio.sessionAtom);
  const [draft, setDraft] = useAtom(handleDraftAtom);
  // What was just saved, until it has been read back.
  const [sent, setSent] = useState<string | null>(null);
  const [saving, setSaving] = useState<Saving>({ _tag: "idle" });
  const current = sent ?? known;
  const typed = draft ?? current;
  const handle = Option.getOrNull(readHandle(typed.replace(AT_PREFIX, "")));
  const isChanged = draft !== null && handle !== current;

  const ownWords = Match.typeTags<HandleTaken, string>()({
    HandleTaken: () => t("profile.handleTaken"),
  });
  const save = async () => {
    if (handle === null || !isChanged) return;
    setSaving({ _tag: "saving" });
    const exit = await Effect.runPromiseExit(saveHandle(handle));
    if (Exit.isFailure(exit)) {
      setSaving({ _tag: "failed", why: failure(exit.cause, ownWords) });
      return;
    }
    setSent(handle);
    setDraft(null);
    refreshSession();
    setSaving({ _tag: "saved" });
  };

  return (
    <Card padding={5}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <Text weight="semibold">{t("profile.handle")}</Text>
          <Text size="sm" color="secondary">
            {t("profile.handleHint")}
          </Text>
        </div>
        <TextInput
          description={t("profile.handleRule")}
          label={t("profile.handle")}
          onChange={(next) => {
            setSaving({ _tag: "idle" });
            setDraft(next);
          }}
          onEnter={save}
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
          onSave={save}
          saving={saving}
        />
      </div>
    </Card>
  );
}
