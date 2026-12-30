import type { ReactNode } from "react";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomMount } from "@effect/atom-react";
import { useFind } from "../../hooks/files/useFind";
import { useWords } from "../../i18n/messages";
import { everythingAtom } from "../../lib/search/names-atoms";
import { SearchResults } from "./SearchResults";

/** Looks through all files, from any folder. What is found takes its place. */
export function FolderSearch({ children }: { children: ReactNode }) {
  const t = useWords();
  const [text, setText] = useFind();
  // The names are here before anyone looks, for when the connection goes.
  useAtomMount(everythingAtom);
  return (
    <div className="flex grow flex-col gap-6">
      <search className="sm:max-w-96">
        <TextInput
          isLabelHidden
          label={t("search.field")}
          onChange={setText}
          placeholder={t("search.field")}
          value={text}
        />
      </search>
      {text.trim() ? <SearchResults query={text} /> : children}
    </div>
  );
}
