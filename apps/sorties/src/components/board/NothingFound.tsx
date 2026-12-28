import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useWords } from "../../i18n/messages";

/** Says that the search hides everything, and clears it. */
export function NothingFound({ onClear }: { onClear: () => void }) {
  const t = useWords();
  return (
    <EmptyState
      actions={
        <Button
          label={t("home.clearSearch")}
          onClick={onClear}
          variant="secondary"
        />
      }
      description={t("home.searchEmpty")}
      headingLevel={2}
      title={t("home.noResultsTitle")}
    />
  );
}
