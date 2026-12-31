import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import type { TransferRow } from "@shikanime-studio/transfert-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { isPasswordShort } from "@shikanime-studio/foundation/sending/draft";
import { LinkFields } from "@shikanime-studio/foundation/sending/link-fields";
import { noRecipients } from "@shikanime-studio/foundation/sending/recipients";
import { MIN_PASSWORD_LENGTH } from "@shikanime-studio/transfert-sdk/details";
import { useState } from "react";
import { useAttempt } from "../../hooks/useAttempt";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { client } from "../../rpc/client";

interface ChangeLinkProps {
  row: TransferRow;
  isOpen: boolean;
  onClose: () => void;
  /** What is known of the links is out of date. */
  onChanged: () => void;
}

/** Changes what is said of a link that was sent. The link stays the same. */
export function ChangeLink({
  row,
  isOpen,
  onClose,
  onChanged,
}: ChangeLinkProps) {
  const t = useWords();
  const title = t("change.title");
  const onOpenChange = (open: boolean) => (open ? null : onClose());
  return (
    <Dialog
      aria-label={title}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      width={440}
    >
      {isOpen ? (
        <Layout
          content={
            <LayoutContent>
              <ChangeForm onChanged={onChanged} onClose={onClose} row={row} />
            </LayoutContent>
          }
          header={<DialogHeader onOpenChange={onOpenChange} title={title} />}
        />
      ) : null}
    </Dialog>
  );
}

function ChangeForm({
  row,
  onClose,
  onChanged,
}: Omit<ChangeLinkProps, "isOpen">) {
  const t = useWords();
  const attempt = useAttempt();
  const day = useDay();
  const [draft, setDraft] = useState<Draft>({
    title: row.title,
    message: row.message,
    password: "",
    days: null,
    recipients: noRecipients,
  });
  const [isOpened, setIsOpened] = useState(false);
  const hasPassword = row.access === "password";

  async function save() {
    const password = isOpened ? null : draft.password || undefined;
    const change = client.changeTransfer(row.id, {
      title: draft.title.trim(),
      message: draft.message.trim(),
      ...(password === undefined ? {} : { password }),
      ...(draft.days === null ? {} : { days: draft.days }),
    });
    if (!(await attempt(change))) return;
    onChanged();
    onClose();
  }

  return (
    <div className="flex flex-col gap-4">
      <LinkFields
        draft={draft}
        end={{
          label: t("change.end"),
          keep: t("change.keepEnd", { date: day(row.expiresAt) }),
          inDays: (days) => t("change.fromToday", { days }),
        }}
        onChange={setDraft}
        password={{
          label: t(hasPassword ? "change.password" : "details.password"),
          hint: hasPassword
            ? t("change.keepPassword")
            : t("details.passwordHint", { count: MIN_PASSWORD_LENGTH }),
        }}
      />
      {hasPassword ? (
        <CheckboxInput
          label={t("change.noPassword")}
          onChange={setIsOpened}
          value={isOpened}
        />
      ) : null}
      <Button
        clickAction={save}
        isDisabled={!isOpened && isPasswordShort(draft)}
        label={t("change.save")}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
