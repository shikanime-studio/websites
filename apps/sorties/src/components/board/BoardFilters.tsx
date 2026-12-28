import type { SortieStatus } from "../../lib/sortie/sortie";
import type { SortieList } from "../../lib/types";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useWords } from "../../i18n/messages";
import { countByStatus } from "../../lib/sortie/board";
import { isSortieStatus } from "../../lib/sortie/sortie";

const ALL = "all";

/** Words to look for, and a status, each with how many there are of it. */
export function BoardFilters({
  sorties,
  query,
  status,
  onQuery,
  onStatus,
}: {
  sorties: SortieList;
  query: string;
  status: SortieStatus | undefined;
  onQuery: (text: string) => void;
  onStatus: (status: SortieStatus | undefined) => void;
}) {
  const t = useWords();
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="sm:w-80">
        <TextInput
          isLabelHidden
          label={t("home.search")}
          onChange={onQuery}
          placeholder={t("home.search")}
          value={query}
        />
      </div>
      <Selector
        isLabelHidden
        label={t("detail.status")}
        onChange={(value) => {
          onStatus(isSortieStatus(value) ? value : undefined);
        }}
        options={[
          {
            label: `${t("home.filterAll")} · ${String(sorties.length)}`,
            value: ALL,
          },
          ...countByStatus(sorties).map(({ status, count }) => ({
            label: `${t(`status.${status}`)} · ${String(count)}`,
            value: status,
          })),
        ]}
        value={status ?? ALL}
      />
    </div>
  );
}
