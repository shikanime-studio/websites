import { TextArea } from "@astryxdesign/core/TextArea";
import { useWords } from "../../i18n/messages";
import {
  addressesIn,
  areRecipientsWrong,
  MaxRecipients,
} from "../../lib/emails/recipients";

interface RecipientsFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/** Asks who gets a link by email. */
export function RecipientsField({ value, onChange }: RecipientsFieldProps) {
  const t = useWords();
  const { wrong } = addressesIn(value);
  return (
    <TextArea
      description={t("emails.toHint")}
      label={t("emails.to")}
      onChange={onChange}
      rows={2}
      {...(areRecipientsWrong(value)
        ? {
            status: {
              type: "error" as const,
              message:
                wrong[0] === undefined
                  ? t("emails.tooMany", { count: MaxRecipients })
                  : t("emails.wrong", { address: wrong[0] }),
            },
          }
        : {})}
      value={value}
      width="100%"
    />
  );
}
