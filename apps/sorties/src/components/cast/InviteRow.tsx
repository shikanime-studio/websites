import type { InviteLink } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useShareSheet } from "@shikanime-studio/design";
import {
  formattingTag,
  useLanguage,
  useStudioWords,
} from "@shikanime-studio/design/i18n";
import { Check } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { inviteUrl } from "../../lib/cast";
import { Client } from "../../rpc/client";

/** How long a copied link says so. */
const COPIED_MS = 1600;

/** One link: whom it is for, until when, and what to do with it. */
export function InviteRow({
  invite,
  shareToken,
  sortieId,
}: {
  invite: InviteLink;
  shareToken: string;
  sortieId: string;
}) {
  const t = useWords();
  const language = useLanguage();
  const onlineOnly = useOnlineOnly();
  const toast = useToast();
  const revokeInvite = useAtomSet(Client.mutation("revokeInvite"), {
    mode: "promiseExit",
  });
  const [isCopied, setIsCopied] = useState(false);
  const { share: shareWord } = useStudioWords();
  const share = useShareSheet();
  const url = inviteUrl(shareToken, invite.token);
  const title = invite.label || t(`role.${invite.role}`);

  async function copy() {
    await navigator.clipboard.writeText(`${window.location.origin}${url}`);
    setIsCopied(true);
    window.setTimeout(() => {
      setIsCopied(false);
    }, COPIED_MS);
  }

  async function revoke() {
    const exit = await revokeInvite({
      payload: { sortieId, inviteId: invite.id },
      reactivityKeys: [{ sortie: [String(sortieId)] }],
    });
    if (exit._tag === "Failure") {
      toast({ body: t("invite.revokeFailed"), type: "error" });
    }
  }

  return (
    <li className="border-border flex flex-wrap items-center gap-2 border px-3 py-2">
      <span className="studio-label">{t(`role.${invite.role}`)}</span>
      <span className="text-primary min-w-0 flex-1 truncate text-xs">
        {invite.label || url}
      </span>
      <span className="text-secondary text-sm">
        {invite.expiresAt
          ? t("invite.until", {
              date: new Date(invite.expiresAt).toLocaleDateString(
                formattingTag[language],
              ),
            })
          : t("invite.never")}
      </span>
      {share ? (
        <Button
          clickAction={() =>
            share({ title, url: `${window.location.origin}${url}` })
          }
          label={shareWord}
          size="sm"
          variant="secondary"
        />
      ) : null}
      <Button
        icon={isCopied ? <Check size={20} /> : undefined}
        label={t(isCopied ? "sortie.copied" : "sortie.copyLink")}
        onClick={() => {
          void copy();
        }}
        size="sm"
        variant="secondary"
      />
      <Button
        label={t("invite.revoke")}
        onClick={() => {
          void revoke();
        }}
        {...onlineOnly}
        size="sm"
        variant="ghost"
      />
    </li>
  );
}
