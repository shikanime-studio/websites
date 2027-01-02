import type { SearchableItem } from "@astryxdesign/core/Typeahead";
import type { Found, SearchEntry } from "../../search/search";
import {
  CommandPalette,
  CommandPaletteFooter,
} from "@astryxdesign/core/CommandPalette";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useRef } from "react";
import { pointedAtom } from "../../pointing/pointing-atoms";
import { search } from "../../search/search";
import { MarkedResult } from "../pointing/MarkedResult";
import { FoundLine } from "./FoundLine";
import { SearchInput } from "./SearchInput";

type Item = SearchableItem<Found & { readonly group: string }>;

const toItem = (found: Found): Item => ({
  ...{ id: found.id, label: found.label, auxiliaryData: found },
});

/** Changes when there is more to find, which comes from a device or a server. */
const allKnown = (entries: readonly SearchEntry[]): string =>
  entries
    .map(({ id, label, text }) => `${id} ${label} ${text?.length ?? ""}`)
    .join("\n");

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

function Trouble({ text }: { text: string }) {
  return (
    <div className="px-4 py-2" role="status">
      <Text type="supporting">{text}</Text>
    </div>
  );
}

/** Finds and does anything by its name, and points at where it is. */
export function SearchPalette({
  entries,
  hint,
  trouble,
  onClose,
}: {
  entries: readonly SearchEntry[];
  /** What it can be asked for, in the empty field. */
  hint: string;
  /** What can't be found now, and why. */
  trouble?: string | undefined;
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
      input={<SearchInput hint={hint} known={allKnown(entries)} />}
      footer={
        <>
          <MarkedResult whereIs={(id) => foundBy(id)?.where} />
          {trouble !== undefined && <Trouble text={trouble} />}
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
