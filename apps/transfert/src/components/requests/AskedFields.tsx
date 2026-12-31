import type { Lifetime } from "@shikanime-studio/transfert-sdk/details";
import { Selector } from "@astryxdesign/core/Selector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import {
  LifetimesInDays,
  MAX_MESSAGE_LENGTH,
  MAX_TITLE_LENGTH,
  USUAL_LIFETIME,
} from "@shikanime-studio/transfert-sdk/details";
import { useWords } from "../../i18n/messages";

/** What someone says of the files that they ask for. */
export interface Asked {
  readonly title: string;
  readonly message: string;
  readonly days: Lifetime;
}

const lifetimeOf = (value: string): Lifetime =>
  LifetimesInDays.find((days) => String(days) === value) ?? USUAL_LIFETIME;

/** What the files are for, and until when they can be sent. */
export function AskedFields({
  asked,
  onChange,
}: {
  asked: Asked;
  onChange: (asked: Asked) => void;
}) {
  const t = useWords();
  return (
    <>
      <TextInput
        description={t("request.forHint")}
        label={t("request.for")}
        onChange={(title) =>
          onChange({ ...asked, title: title.slice(0, MAX_TITLE_LENGTH) })
        }
        value={asked.title}
        width="100%"
      />
      <TextArea
        label={t("request.message")}
        maxLength={MAX_MESSAGE_LENGTH}
        onChange={(message) => onChange({ ...asked, message })}
        rows={3}
        value={asked.message}
        width="100%"
      />
      <Selector
        label={t("request.end")}
        onChange={(value) => onChange({ ...asked, days: lifetimeOf(value) })}
        options={LifetimesInDays.map((days) => ({
          value: String(days),
          label: t("details.days", { days }),
        }))}
        value={String(asked.days)}
        width="100%"
      />
    </>
  );
}
