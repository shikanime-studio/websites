import {
  AddedEurosSchema,
  checkoutSite,
} from "@shikanime-studio/accounts-sdk/own-credit";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useAddCredit } from "../../hooks/useAddCredit";
import { useWords } from "../../i18n/messages";
import { eurosOf } from "../../lib/credit/money";

/** The amounts that can be added, each leading to Stripe. */
export function AddCredit() {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const language = useLanguage();
  const { add, isAdding } = useAddCredit();
  return (
    <div className="flex flex-wrap gap-2">
      {AddedEurosSchema.literals.map((euros) => (
        <StudioLeavingButton
          key={euros}
          isDisabled={isAdding}
          {...onlineOnly}
          label={t("credit.add", { amount: eurosOf(euros, language) })}
          onClick={() => void add(euros)}
          size="sm"
          to={checkoutSite}
          variant="secondary"
        />
      ))}
    </div>
  );
}
