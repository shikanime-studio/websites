import type { Lifetime } from "@shikanime-studio/transfert-sdk/details";
import type { Draft } from "../../sending/draft";
import { Selector } from "@astryxdesign/core/Selector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import {
  LifetimesInDays,
  MAX_MESSAGE_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@shikanime-studio/transfert-sdk/details";
import { isPasswordShort } from "../../sending/draft";
import { useSendingWords } from "../../sending/words";

interface LinkFieldsProps {
  draft: Draft;
  onChange: (draft: Draft) => void;
  /** How the end is asked for, and what leaves it where it is. */
  end: {
    readonly label: string;
    readonly keep?: string;
    readonly inDays: (days: Lifetime) => string;
  };
  password: { readonly label: string; readonly hint: string };
}

const kept = "kept";

/** When the link ends, or that its end stays where it is. */
function EndField({ draft, onChange, end }: Omit<LinkFieldsProps, "password">) {
  const inDays = LifetimesInDays.map((days) => ({
    value: String(days),
    label: end.inDays(days),
  }));
  const daysOf = (value: string) =>
    LifetimesInDays.find((days) => String(days) === value) ?? null;
  return (
    <Selector
      label={end.label}
      onChange={(value) => onChange({ ...draft, days: daysOf(value) })}
      options={[
        ...(end.keep ? [{ value: kept, label: end.keep }] : []),
        ...inDays,
      ]}
      value={draft.days === null ? kept : String(draft.days)}
      width="100%"
    />
  );
}

function PasswordField({
  draft,
  onChange,
  password,
}: Omit<LinkFieldsProps, "end">) {
  const t = useSendingWords();
  const message = t("details.passwordShort", { count: MIN_PASSWORD_LENGTH });
  return (
    <TextInput
      description={password.hint}
      label={password.label}
      onChange={(value) => onChange({ ...draft, password: value })}
      {...(isPasswordShort(draft) && { status: { type: "error", message } })}
      type="password"
      value={draft.password}
      width="100%"
    />
  );
}

/** What a sender can say of a link: all of it can be left out. */
export function LinkFields({ end, password, ...edited }: LinkFieldsProps) {
  const t = useSendingWords();
  const { draft, onChange } = edited;
  return (
    <div className="flex w-full flex-col gap-4">
      <TextInput
        label={t("details.title")}
        onChange={(title) =>
          onChange({ ...draft, title: title.slice(0, MAX_TITLE_LENGTH) })
        }
        value={draft.title}
        width="100%"
      />
      <TextArea
        label={t("details.message")}
        maxLength={MAX_MESSAGE_LENGTH}
        onChange={(message) => onChange({ ...draft, message })}
        rows={3}
        value={draft.message}
        width="100%"
      />
      <EndField end={end} {...edited} />
      <PasswordField password={password} {...edited} />
    </div>
  );
}
