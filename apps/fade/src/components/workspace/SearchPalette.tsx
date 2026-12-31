import type { SearchableItem } from "@astryxdesign/core/Typeahead";
import type { Found } from "../../lib/workspace/search";
import {
  CommandPalette,
  CommandPaletteFooter,
} from "@astryxdesign/core/CommandPalette";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useRef } from "react";
import { useSearchEntries } from "../../hooks/workspace/useSearchEntries";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { pointedAtom } from "../../lib/pointing/pointing-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { search } from "../../lib/workspace/search";
import { isSearchingAtom } from "../../lib/workspace/sought-atoms";
import { MarkedResult } from "../pointing/MarkedResult";
import { Spotlight } from "../pointing/Spotlight";
import { SearchInput } from "./SearchInput";

type Item = SearchableItem<Found & { readonly group: string }>;

const toItem = (found: Found): Item => ({
  ...{ id: found.id, label: found.label, auxiliaryData: found },
});

/** Finds and does anything by its name. */
export function SearchPalette() {
  const [isOpen, setOpen] = useAtom(isSearchingAtom);

  useHotkey(shortcuts.search, () => setOpen(!isOpen), { requireReset: true });

  return (
    <>
      <Spotlight />
      {isOpen && <OpenPalette onClose={() => setOpen(false)} />}
    </>
  );
}

function OpenPalette({ onClose }: { onClose: () => void }) {
  const t = useWords();
  const amount = useAmount();
  const entries = useSearchEntries();
  const point = useAtomSet(pointedAtom);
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
      input={<SearchInput />}
      footer={
        <>
          <MarkedResult
            whereIs={(id) =>
              foundRef.current.find((each) => each.id === id)?.where
            }
          />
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
        if (!chosen) return;
        chosen.run(chosen.amount);
        point({ _tag: "choose", where: chosen.where });
      }}
    />
  );
}
