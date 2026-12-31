import type { Audience } from "@shikanime-studio/fade-sdk/shared-module";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Audiences } from "@shikanime-studio/fade-sdk/shared-module";
import { useWords } from "../../i18n/messages";

interface AudienceChoiceProps {
  audience: Audience;
  /** Everyone can add it already, so its page is the link. */
  isOffered: boolean;
  onChange: (audience: Audience) => void;
}

/** For whom a module is: who has its link, or everyone after a review. */
export function AudienceChoice({
  audience,
  isOffered,
  onChange,
}: AudienceChoiceProps) {
  const t = useWords();
  return (
    <RadioList
      label={t("market.forWhom")}
      value={audience}
      onChange={(value) => {
        const chosen = Audiences.find((one) => one === value);
        if (chosen) onChange(chosen);
      }}
    >
      <RadioListItem
        description={t(isOffered ? "market.linkNot" : "market.linkWhy")}
        isDisabled={isOffered}
        label={t("market.link")}
        value="link"
      />
      <RadioListItem
        description={t("market.marketWhy")}
        label={t("market.market")}
        value="market"
      />
    </RadioList>
  );
}
