import { useAtomSet } from "@effect/atom-react";
import { StudioEditableText, StudioIconButton } from "@shikanime-studio/design";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { longest } from "@shikanime-studio/links-sdk/contract";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { PageKeys, setAboutAtom } from "../../rpc/client";

/** What someone says of themselves, over their links. */
export function AboutYou({ about }: { about: string }) {
  const t = useWords();
  const [isEditing, setIsEditing] = useState(false);
  const setAbout = useAtomSet(setAboutAtom, { mode: "promiseExit" });
  const { change, isChanging } = useChange();
  const keep = (typed: string) =>
    void change(
      () => setAbout({ payload: { about: typed }, reactivityKeys: PageKeys }),
      (never: never) => never,
    );
  return (
    <div className="flex min-h-10 items-center gap-2">
      <div className="min-w-0 flex-1 wrap-anywhere">
        <StudioEditableText
          isEditing={isEditing}
          label={t("own.about")}
          maxLength={longest.about}
          onEditingChange={setIsEditing}
          onKeep={keep}
          value={about}
        >
          {about || (
            <span className="text-secondary">{t("own.aboutNone")}</span>
          )}
        </StudioEditableText>
      </div>
      <StudioIconButton
        icon={<Pencil className="size-4" />}
        isLoading={isChanging}
        label={t("own.aboutEdit")}
        onClick={() => setIsEditing(true)}
        variant="ghost"
        {...useOnlineOnly()}
      />
    </div>
  );
}
