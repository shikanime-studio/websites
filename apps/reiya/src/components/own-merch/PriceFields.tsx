import type { ItemDraft } from "../../lib/own-merch/written";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { useWords } from "../../i18n/messages";
import { Currencies } from "../../lib/own-merch/written";

type PriceDraft = Pick<ItemDraft, "amount" | "currency">;

/** What a piece costs, in the currency its maker asks for. */
export function PriceFields({
  draft: { amount, currency },
  onChange,
}: {
  draft: PriceDraft;
  onChange: (price: PriceDraft) => void;
}) {
  const t = useWords();
  return (
    <div className="grid grid-cols-2 gap-2">
      <NumberInput
        hasClear
        isOptional
        label={t("own.price")}
        min={0}
        onChange={(typed) => onChange({ amount: typed, currency })}
        value={amount}
        width="100%"
      />
      <Selector
        label={t("own.currency")}
        onChange={(chosen) => onChange({ amount, currency: chosen })}
        options={[...new Set<string>([...Currencies, currency])]}
        value={currency}
        width="100%"
      />
    </div>
  );
}
