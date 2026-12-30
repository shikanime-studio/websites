import type { TransferRow } from "@shikanime-studio/transfert-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { EmailOutcomes } from "@shikanime-studio/foundation/sending/email-outcomes";
import { RecipientsField } from "@shikanime-studio/foundation/sending/recipients-field";
import {
  addressesIn,
  areRecipientsWrong,
} from "@shikanime-studio/transfert-sdk/recipients";
import { useState } from "react";
import { useEmailLink } from "../../hooks/useEmailLink";
import { useWords } from "../../i18n/messages";

interface EmailLinkProps {
  row: TransferRow;
  isOpen: boolean;
  onClose: () => void;
}

/** Emails a link that is there already, and shows who had it. */
export function EmailLink({ row, isOpen, onClose }: EmailLinkProps) {
  const t = useWords();
  const title = t("emails.title");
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
              <EmailForm row={row} />
            </LayoutContent>
          }
          header={<DialogHeader onOpenChange={onOpenChange} title={title} />}
        />
      ) : null}
    </Dialog>
  );
}

function EmailForm({ row: { id, recipients } }: Pick<EmailLinkProps, "row">) {
  const t = useWords();
  const [written, setWritten] = useState("");
  const email = useEmailLink(id);
  const { addresses } = addressesIn(written);
  return (
    <div className="flex flex-col gap-4">
      <RecipientsField onChange={setWritten} value={written} />
      <Button
        clickAction={async () => {
          if (await email(addresses)) setWritten("");
        }}
        isDisabled={addresses.length === 0 || areRecipientsWrong(written)}
        label={t("emails.send")}
        variant="primary"
        width="100%"
      />
      <EmailOutcomes
        onAgain={async (addresses) => {
          await email(addresses);
        }}
        recipients={recipients}
      />
    </div>
  );
}
