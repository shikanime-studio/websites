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

/** Asks who gets a link by email, one address after another. */
export function RecipientsField({ value, onChange }: RecipientsFieldProps) {
  const t = useSendingWords();
  const inputRef = useRef<HTMLInputElement>(null);
  // Half an address is no mistake while someone still types it.
  const [isLeft, setIsLeft] = useState(false);
  const wrong = isLeft ? wrongIn(value) : undefined;
  const isTooMany = areTooMany(value);

  const addTyped = () => {
    onChange(add(value));
    setIsLeft(true);
    inputRef.current?.focus();
  };
  // A field for one address joins the lines of a list to one word.
  const pasteLines = (event: ClipboardEvent) => {
    const text = event.clipboardData.getData("text");
    if (!Lines.test(text.trim())) return;
    event.preventDefault();
    onChange(typed(value, `${value.typing} ${text}`));
    setIsLeft(true);
  };

  return (
    <div className="flex w-full flex-col gap-1" onPaste={pasteLines}>
      <InputGroup
        label={t("emails.to")}
        {...(isTooMany || wrong !== undefined
          ? {
              status: {
                type: "error" as const,
                message:
                  wrong === undefined
                    ? t("emails.tooMany", { count: MaxRecipients })
                    : t("emails.wrong", { address: wrong }),
              },
            }
          : {})}
      >
        <TextInput
          isLabelHidden
          label={t("emails.address")}
          onBlur={() => {
            setIsLeft(true);
          }}
          onChange={(typing) => {
            setIsLeft(false);
            onChange(typed(value, typing));
          }}
          onEnter={addTyped}
          ref={inputRef}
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
      <Added
        addresses={value.added}
        onRemove={(address) => {
          onChange(remove(value, address));
          inputRef.current?.focus();
        }}
      />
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
