import type { SearchableItem } from "@astryxdesign/core/Typeahead";
import type { Found, SearchEntry } from "../../search/search";
import {
  CommandPalette,
  CommandPaletteFooter,
} from "@astryxdesign/core/CommandPalette";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet } from "@effect/atom-react";
import { StudioLeaving } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useRef } from "react";
import { pointedAtom } from "../../pointing/pointing-atoms";
import { search } from "../../search/search";
import { MarkedResult } from "../pointing/MarkedResult";
import { SearchInput } from "./SearchInput";

type Item = SearchableItem<Found & { readonly group: string }>;

const toItem = (found: Found): Item => ({
  ...{ id: found.id, label: found.label, auxiliaryData: found },
});

/** What was found last stays known by its id. */
function useFinding(entries: readonly SearchEntry[]) {
  const foundRef = useRef<readonly Found[]>([]);
  return {
    find: (query: string) => {
      const results = search(query, entries);
      foundRef.current = results;
      return results.map(toItem);
    },
    foundBy: (id: string) => foundRef.current.find((each) => each.id === id),
  };
}

/** Finds and does anything by its name, and points at where it is. */
export function SearchPalette({
  entries,
  hint,
  onClose,
}: {
  entries: readonly SearchEntry[];
  /** What it can be asked for, in the empty field. */
  hint: string;
  onClose: () => void;
}) {
  const words = useStudioWords();
  const point = useAtomSet(pointedAtom);
  const { find, foundBy } = useFinding(entries);
  return (
    <CommandPalette<Item>
      isOpen
      label={words.search}
      searchSource={{ search: find, bootstrap: () => find("") }}
      input={
        <SearchInput
          hint={hint}
          // Some are read from the device or a server, and come later.
          known={entries.map(({ id, label }) => `${id} ${label}`).join("\n")}
        />
      }
      footer={
        <>
          <MarkedResult whereIs={(id) => foundBy(id)?.where} />
          <CommandPaletteFooter />
        </>
      }
      renderItem={({ auxiliaryData: found }) =>
        found ? <FoundLine found={found} /> : null
      }
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      onValueChange={(id) => {
        const chosen = foundBy(id);
        if (!chosen) return;
        chosen.run(chosen.amount);
        point({ _tag: "choose", where: chosen.where });
      }}
    />
  );
}

/** One result: its icon, its name, and what tells it from others. */
function FoundLine({
  found: { amount, detail, icon, label, leadsTo, range },
}: {
  found: Found;
}) {
  return (
    <span className="flex w-full items-center gap-3">
      {icon && (
        <span
          aria-hidden
          className="text-secondary flex size-4 shrink-0 items-center justify-center [&>svg]:size-4"
        >
          {icon}
        </span>
      )}
      {/* The detail goes below the name where both don't fit on a line. */}
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
        <span className="max-w-full grow truncate">
          {amount === undefined || !range ? label : range.labelAt(amount)}
        </span>
        {detail && (
          <Text maxLines={1} type="supporting">
            {detail}
          </Text>
        )}
      </span>
      {leadsTo !== undefined && <StudioLeaving to={leadsTo} />}
    </span>
  );
}
