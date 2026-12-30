import { useTypedText } from "@shikanime-studio/design";
import { useNavigate, useSearch } from "@tanstack/react-router";

/**
 * What is looked for, kept in the address: it is there again when someone comes
 * back from what they found.
 */
export function useFind() {
  const navigate = useNavigate();
  const { find: kept = "" } = useSearch({ strict: false });
  return useTypedText(kept, (text) => {
    void navigate({
      to: ".",
      search: ({ find: _, ...others }) => ({
        ...others,
        ...(text && { find: text }),
      }),
      // Going back leads out of the search, not through every word of it.
      replace: true,
      resetScroll: false,
    });
  });
}
