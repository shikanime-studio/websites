import type { SortieChoice } from "@shikanime-studio/sorties-sdk/files";
import { Text } from "@astryxdesign/core/Text";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { filesPath } from "@shikanime-studio/sorties-sdk/files";
import { useWords } from "../../i18n/messages";
import { SORTIES_SITE } from "../../lib/config";

/** The photos are there, and everyone on the sortie was told. */
export function SentToSortie({
  sortie: { title, token },
  count,
}: {
  sortie: SortieChoice;
  count: number;
}) {
  const t = useWords();
  return (
    <div className="flex flex-col items-start gap-4">
      <Text role="status">{t("sortie.sent", { count, title })}</Text>
      <StudioLeavingButton
        href={`${SORTIES_SITE}${filesPath(token)}`}
        label={t("sortie.open")}
        target="_blank"
        variant="secondary"
      />
    </div>
  );
}
