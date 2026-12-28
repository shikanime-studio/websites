import type { InviteLink } from "../../lib/types";
import type { SortieRole } from "../../schema";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import {
  inviteUrl,
  isInviteUsable,
  isSortieRole,
  SORTIE_ROLES,
} from "../../lib/cast";
import { Client } from "../../rpc/client";

/** How long a link can last, in days. Zero is for ever. */
const DAY_OPTIONS = [0, 7, 30];

/**
 * Invitations are links, not account lookups. Pick a role, get a URL, send it
 * however you like; the link is the capability and it can be revoked.
 */
export function InvitePanel({
  sortieId,
  shareToken,
  invites,
}: {
  sortieId: number;
  shareToken: string;
  invites: readonly InviteLink[];
}) {
  const t = useWords();
  const language = useLanguage();
  const onlineOnly = useOnlineOnly();
  const createInvite = useAtomSet(Client.mutation("createInvite"), {
    mode: "promiseExit",
  });
  const revokeInvite = useAtomSet(Client.mutation("revokeInvite"), {
    mode: "promiseExit",
  });
  const toast = useToast();
  const [role, setRole] = useState<SortieRole>("cosplayer");
  const [label, setLabel] = useState("");
  const [days, setDays] = useState("30");
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const active = invites.filter((invite) => isInviteUsable(invite));

  function copy(invite: InviteLink) {
    const url = `${window.location.origin}${inviteUrl(shareToken, invite.token)}`;
    void navigator.clipboard.writeText(url).then(() => {
      setCopiedId(invite.id);
      window.setTimeout(() => {
        setCopiedId(null);
      }, 1600);
    });
  }

  function create() {
    setBusy(true);
    void createInvite({
      payload: { sortieId, role, label, days: Number(days) },
      reactivityKeys: [{ sortie: [String(sortieId)] }],
    }).then((exit) => {
      setBusy(false);
      if (exit._tag === "Failure") {
        toast({ body: t("invite.createFailed"), type: "error" });
        return;
      }
      setLabel("");
    });
  }

  function revoke(invite: InviteLink) {
    void revokeInvite({
      payload: { sortieId, inviteId: invite.id },
      reactivityKeys: [{ sortie: [String(sortieId)] }],
    }).then((exit) => {
      if (exit._tag === "Failure") {
        toast({ body: t("invite.revokeFailed"), type: "error" });
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-secondary text-xs leading-relaxed">
        {t("invite.intro")}
      </p>

      <div className="grid gap-2 sm:grid-cols-[150px_minmax(0,1fr)_130px_auto]">
        <Selector
          label={t("cast.role")}
          onChange={(value) => {
            if (isSortieRole(value)) setRole(value);
          }}
          options={SORTIE_ROLES.map((item) => ({
            label: t(`role.${item}`),
            value: item,
          }))}
          size="sm"
          value={role}
        />
        <TextInput
          label={t("invite.note")}
          onChange={setLabel}
          placeholder={t("invite.notePlaceholder")}
          size="sm"
          value={label}
        />
        <Selector
          label={t("invite.expires")}
          onChange={setDays}
          options={DAY_OPTIONS.map((count) => ({
            label:
              count === 0
                ? t("invite.never")
                : t("invite.days", { days: count }),
            value: String(count),
          }))}
          size="sm"
          value={days}
        />
        <div className="flex items-end">
          <Button
            icon={<Plus size={20} />}
            isLoading={busy}
            label={t("invite.create")}
            onClick={create}
            {...onlineOnly}
            size="sm"
            variant="secondary"
          />
        </div>
      </div>

      {active.length === 0 ? (
        <p className="text-secondary text-[11.5px]">{t("invite.none")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {active.map((invite) => (
            <li
              className="border-border flex flex-wrap items-center gap-2 border px-3 py-2"
              key={String(invite.id)}
            >
              <span className="studio-label">{t(`role.${invite.role}`)}</span>
              <span className="text-primary min-w-0 flex-1 truncate text-xs">
                {invite.label || inviteUrl(shareToken, invite.token)}
              </span>
              <span className="text-secondary text-[10.5px]">
                {invite.expiresAt
                  ? t("invite.until", {
                      date: new Date(invite.expiresAt).toLocaleDateString(
                        formattingTag[language],
                      ),
                    })
                  : t("invite.never")}
              </span>
              <Button
                icon={copiedId === invite.id ? <Check size={20} /> : undefined}
                label={t(
                  copiedId === invite.id ? "sortie.copied" : "sortie.copyLink",
                )}
                onClick={() => {
                  copy(invite);
                }}
                size="sm"
                variant="secondary"
              />
              <Button
                label={t("invite.revoke")}
                onClick={() => {
                  revoke(invite);
                }}
                {...onlineOnly}
                size="sm"
                variant="ghost"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
