import type { ClipboardEvent } from "react";
import type { Recipients } from "../../sending/recipients";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { InputGroup } from "@astryxdesign/core/InputGroup";
import { TextInput } from "@astryxdesign/core/TextInput";
import { StudioIconButton } from "@shikanime-studio/design";
import { MaxRecipients } from "@shikanime-studio/transfert-sdk/recipients";
import { useRef, useState } from "react";
import {
  add,
  areTooMany,
  remove,
  type as typed,
  wrongIn,
} from "../../sending/recipients";
import { useSendingWords } from "../../sending/words";

interface RecipientsFieldProps {
  value: Recipients;
  onChange: (value: Recipients) => void;
}

const Lines = /[\r\n]/;

/** What is typed, pasted and added, and what is wrong with it. */
function useRecipients({ value, onChange }: RecipientsFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  // Half an address is no mistake while someone still types it.
  const [isLeft, setIsLeft] = useState(false);
  const change = (next: Recipients, isDone: boolean) => {
    onChange(next);
    setIsLeft(isDone);
  };
  return {
    inputRef,
    wrong: isLeft ? wrongIn(value) : undefined,
    leave: () => {
      setIsLeft(true);
    },
    write: (typing: string) => {
      change(typed(value, typing), false);
    },
    addTyped: () => {
      change(add(value), true);
      inputRef.current?.focus();
    },
    // A field for one address joins the lines of a list to one word.
    pasteLines: (event: ClipboardEvent) => {
      const text = event.clipboardData.getData("text");
      if (!Lines.test(text.trim())) return;
      event.preventDefault();
      change(typed(value, `${value.typing} ${text}`), true);
    },
    drop: (address: Recipients["added"][number]) => {
      onChange(remove(value, address));
      inputRef.current?.focus();
    },
  };
}

/** What to say below the field, or null while nothing is wrong. */
function useMistake(value: Recipients, wrong: string | undefined) {
  const t = useSendingWords();
  if (wrong !== undefined) return t("emails.wrong", { address: wrong });
  return areTooMany(value)
    ? t("emails.tooMany", { count: MaxRecipients })
    : null;
}

/** Asks who gets a link, one email address or handle after another. */
export function RecipientsField({ value, onChange }: RecipientsFieldProps) {
  const t = useSendingWords();
  const { inputRef, wrong, leave, write, addTyped, pasteLines, drop } =
    useRecipients({ value, onChange });
  const message = useMistake(value, wrong);

  return (
    <div className="flex w-full flex-col gap-1" onPaste={pasteLines}>
      <InputGroup
        label={t("emails.to")}
        {...(message !== null && { status: { type: "error", message } })}
      >
        <TextInput
          isLabelHidden
          label={t("emails.address")}
          onBlur={leave}
          onChange={write}
          onEnter={addTyped}
          placeholder={t("emails.address")}
          ref={inputRef}
          // For its keyboard. A handle is none, which nothing here checks.
          type="email"
          value={value.typing}
          width="100%"
        />
        <Button
          isDisabled={value.typing.trim() === ""}
          label={t("emails.add")}
          onClick={addTyped}
          variant="secondary"
        />
      </InputGroup>
      <Added addresses={value.added} onRemove={drop} />
    </div>
  );
}

function Added({
  addresses,
  onRemove,
}: {
  addresses: Recipients["added"];
  onRemove: (address: Recipients["added"][number]) => void;
}) {
  const t = useSendingWords();
  if (addresses.length === 0) return null;
  return (
    <ul
      aria-label={t("emails.added")}
      className="m-0 flex list-none flex-col p-0"
    >
      {addresses.map((address) => (
        <li
          className="border-border flex items-center justify-between gap-2 border-b text-sm"
          key={address}
        >
          <span className="min-w-0 break-all">{address}</span>
          <StudioIconButton
            icon={<Icon icon="close" />}
            isIconOnly
            label={t("emails.remove", { address })}
            onClick={() => {
              onRemove(address);
            }}
            size="sm"
            variant="ghost"
          />
        </li>
      ))}
    </ul>
  );
}
