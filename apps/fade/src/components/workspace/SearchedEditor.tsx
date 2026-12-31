import type { SearchedProps } from "@shikanime-studio/foundation/search";
import { useSearchEntries } from "../../hooks/workspace/useSearchEntries";

/** What the search finds in the editor: tools, sliders, photos, versions. */
export function SearchedEditor({ children }: SearchedProps) {
  return children(
    useSearchEntries().map(({ icon: Icon, ...entry }) => ({
      ...entry,
      icon: Icon && <Icon />,
    })),
  );
}
