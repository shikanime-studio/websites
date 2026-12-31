import type { GuestItem } from "../../lib/people/guests";
import { TypeaheadItem } from "@astryxdesign/core/Typeahead";
import { StudioAvatar } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { guestsOf } from "../../lib/people/guests";

/** Someone in the list, and how they are known. */
export function GuestLine({ item }: { item: GuestItem }) {
  const t = useWords();
  if (item.auxiliaryData?.kind === "studio") {
    const { name, image } = item.auxiliaryData.person;
    return (
      <TypeaheadItem
        description={t("guest.studio")}
        // Two people can have one name, and no address tells them apart yet.
        icon={<StudioAvatar name={name} src={image} size="sm" />}
        item={item}
      />
    );
  }
  const { kind = "new" } = item.auxiliaryData ?? {};
  const [guest] = guestsOf(item);
  return (
    <TypeaheadItem
      description={
        kind === "new" || !guest
          ? t("guest.new")
          : t(`guest.${kind}`, { email: guest.email })
      }
      item={item}
    />
  );
}
