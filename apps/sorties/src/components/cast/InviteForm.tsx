import type { SortieRole } from "../../schema";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { isSortieRole, SORTIE_ROLES } from "../../lib/cast";
import { Client } from "../../rpc/client";

/** How long a link can last, in days. Zero is for ever. */
const DAY_OPTIONS = [0, 7, 30];

/** Makes a link for a role, with a note of whom it is for. */
export function InviteForm({ sortieId }: { sortieId: string }) {
  const t = useWords();
  const why = useWhy();
  const onlineOnly = useOnlineOnly();
  const toast = useToast();
  const createInvite = useAtomSet(Client.mutation("createInvite"), {
    mode: "promiseExit",
  });
  const [role, setRole] = useState<SortieRole>("cosplayer");
  const [label, setLabel] = useState("");
  const [days, setDays] = useState("30");
  const [isBusy, setIsBusy] = useState(false);

  async function create() {
    setIsBusy(true);
    const exit = await createInvite({
      payload: { sortieId, role, label, days: Number(days) },
      reactivityKeys: [{ sortie: [String(sortieId)] }],
    });
    setIsBusy(false);
    if (exit._tag === "Success") setLabel("");
    else toast({ body: why(exit.cause), type: "error" });
  }

  return (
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
            count === 0 ? t("invite.never") : t("invite.days", { days: count }),
          value: String(count),
        }))}
        size="sm"
        value={days}
      />
      <div className="flex items-end">
        <Button
          icon={<Plus size={20} />}
          isLoading={isBusy}
          label={t("invite.create")}
          onClick={() => {
            void create();
          }}
          {...onlineOnly}
          size="sm"
          variant="secondary"
        />
      </div>
    </div>
  );
}
