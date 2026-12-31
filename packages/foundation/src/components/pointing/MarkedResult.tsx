import type { Whereabouts } from "../../pointing/whereabouts";
import { useCommandPaletteContext } from "@astryxdesign/core/CommandPalette";
import { useAtomSet } from "@effect/atom-react";
import { useEffect, useEffectEvent } from "react";
import { pointedAtom } from "../../pointing/pointing-atoms";

/**
 * Enter takes the best result, without an arrow key before it. Where the one is
 * that it would take is pointed at on the page.
 */
export function MarkedResult({
  whereIs,
}: {
  whereIs: (id: string) => Whereabouts | undefined;
}) {
  const context = useCommandPaletteContext();
  const point = useAtomSet(pointedAtom);
  const results = context?.searchResults;
  const highlight = context?.setHighlightedIndex;
  useEffect(() => {
    if (results?.length) highlight?.(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only for new results
  }, [results]);

  const index = context?.highlightedIndex ?? -1;
  // Before anyone typed or moved, the first is not what they look for.
  const isLookedAt = index > 0 || Boolean(context?.search);
  const marked = isLookedAt
    ? context?.selectableItems[index]?.value
    : undefined;
  const mark = useEffectEvent((id: string | undefined) =>
    point({ _tag: "mark", where: id === undefined ? undefined : whereIs(id) }),
  );
  useEffect(() => mark(marked), [marked]);
  useEffect(() => () => point({ _tag: "mark", where: undefined }), [point]);
  // Tells the styles which window is the search.
  return <span data-search hidden />;
}
