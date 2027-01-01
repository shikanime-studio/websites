import type { Placed } from "@shikanime-studio/boites-sdk/boxes";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Text } from "@astryxdesign/core/Text";
import { StudioContentLoading } from "@shikanime-studio/design";
import { StudioLongList } from "@shikanime-studio/design/list";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { useDeferredValue, useMemo } from "react";
import { useWords } from "../../i18n/messages";
import { find } from "../../lib/search/names";
import { everythingAtom } from "../../lib/search/names-atoms";
import { CannotOpen } from "../navigation/CannotOpen";
import { FoundRow } from "./FoundRow";

/** What has these words in its name. */
export function SearchResults({ query }: { query: string }) {
  const t = useWords();
  return (
    <Loaded
      atom={everythingAtom}
      failed={({ cause }) => <CannotOpen address="/" cause={cause} />}
      keepsOlder
      waiting={<StudioContentLoading label={t("search.looking")} />}
    >
      {(everything) => <Found everything={everything} query={query} />}
    </Loaded>
  );
}

function Found({
  everything: { placed, root },
  query,
}: {
  everything: { readonly placed: readonly Placed[]; readonly root: string };
  query: string;
}) {
  const t = useWords();
  // With many files, the field goes first.
  const wanted = useDeferredValue(query);
  const found = useMemo(
    () => find(placed, root, wanted),
    [placed, root, wanted],
  );
  if (found.length === 0) {
    return (
      <EmptyState
        description={t("search.nothingBody")}
        title={t("search.nothingTitle", { query: wanted.trim() })}
      />
    );
  }
  return (
    <>
      <Text role="status" size="sm">
        {t("search.count", { count: found.length })}
      </Text>
      <StudioLongList
        aria-label={t("search.found")}
        className="m-0 flex list-none flex-col gap-2 p-0"
        items={found}
        keyOf={({ entry }) => entry.id}
      >
        {(one, place) => <FoundRow found={one} place={place} />}
      </StudioLongList>
    </>
  );
}
