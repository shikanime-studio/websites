import type { SearchableItem } from "@astryxdesign/core/Typeahead";
import type { Found } from "../../lib/workspace/search";
import {
  CommandPalette,
  CommandPaletteFooter,
  CommandPaletteInput,
  useCommandPaletteContext,
} from "@astryxdesign/core/CommandPalette";
import { Text } from "@astryxdesign/core/Text";
import { useAtom } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { useKeydown } from "../../hooks/useKeydown";
import { useSearchEntries } from "../../hooks/workspace/useSearchEntries";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { search } from "../../lib/workspace/search";
import { isSearchingAtom } from "../../lib/workspace/sought-atoms";

type Item = SearchableItem<Found & { readonly group: string }>;

const toItem = (found: Found): Item => ({
  ...{ id: found.id, label: found.label, auxiliaryData: found },
});

/** Finds and does anything by its name. Opens with Control K, or Command K. */
export function SearchPalette() {
  const [isOpen, setOpen] = useAtom(isSearchingAtom);

  useKeydown((event) => {
    const isCommand = event.ctrlKey || event.metaKey;
    if (!isCommand || event.shiftKey || event.altKey || event.repeat) return;
    if (event.key.toLowerCase() !== "k") return;
    event.preventDefault();
    setOpen(!isOpen);
  });

  return isOpen ? <OpenPalette onClose={() => setOpen(false)} /> : null;
}

function OpenPalette({ onClose }: { onClose: () => void }) {
  const t = useWords();
  const amount = useAmount();
  const entries = useSearchEntries();
  const foundRef = useRef<readonly Found[]>([]);
  const find = (query: string) => {
    const results = search(query, entries);
    foundRef.current = results;
    return results.map(toItem);
  };

  return (
    <CommandPalette<Item>
      isOpen
      label={t("fade.search")}
      searchSource={{ search: find, bootstrap: () => find("") }}
      input={
        <CommandPaletteInput placeholder={t("search.hint")} />
      }
      footer={
        <>
          <FirstIsNext />
          <CommandPaletteFooter />
        </>
      }
      renderItem={({ label, auxiliaryData }) => (
        <span className="flex w-full items-center gap-3">
          {auxiliaryData?.icon && (
            <auxiliaryData.icon
              aria-hidden
              className="text-secondary h-4 w-4 shrink-0"
            />
          )}
          <span className="flex-1 truncate">
            {auxiliaryData?.amount === undefined
              ? label
              : t("search.setTo", {
                  label,
                  amount: amount(auxiliaryData.amount),
                })}
          </span>
          {auxiliaryData?.detail && (
            <Text type="supporting">{auxiliaryData.detail}</Text>
          )}
        </span>
      )}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      onValueChange={(id) => {
        const chosen = foundRef.current.find((each) => each.id === id);
        chosen?.run(chosen.amount);
      }}
    />
  );
}

/** Enter takes the best result, without an arrow key before it. */
function FirstIsNext() {
  const context = useCommandPaletteContext();
  const results = context?.searchResults;
  const highlight = context?.setHighlightedIndex;
  useEffect(() => {
    if (results?.length) highlight?.(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only for new results
  }, [results]);
  return null;
}
