import { TextArea } from "@astryxdesign/core/TextArea";
import {
  addressesIn,
  areRecipientsWrong,
  MaxRecipients,
} from "@shikanime-studio/transfert-sdk/recipients";
import { useSendingWords } from "../../sending/words";

interface RecipientsFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/** Asks who gets a link by email. */
export function RecipientsField({ value, onChange }: RecipientsFieldProps) {
  const t = useSendingWords();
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
