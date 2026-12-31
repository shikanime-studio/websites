import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useDeferredValue, useMemo } from "react";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { find } from "../../lib/search/names";
import { everythingAtom } from "../../lib/search/names-atoms";
import { CannotOpen } from "../navigation/CannotOpen";
import { FoundRow } from "./FoundRow";

const { mostFound } = PAGE_POLICY;

/** What has these words in its name. */
export function SearchResults({ query }: { query: string }) {
  const t = useWords();
  const result = useAtomValue(everythingAtom);
  const everything = AsyncResult.getOrElse(result, () => null);
  // With many files, the field goes first.
  const wanted = useDeferredValue(query);
  const found = useMemo(
    () => everything && find(everything.placed, everything.root, wanted),
    [everything, wanted],
  );
  if (found === null) {
    return AsyncResult.isFailure(result) ? (
      <CannotOpen address="/" cause={result.cause} />
    ) : (
      <StudioContentLoading label={t("search.looking")} />
    );
  }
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
      <ul
        aria-label={t("search.found")}
        className="m-0 flex list-none flex-col gap-2 p-0"
      >
        {found.slice(0, mostFound).map((one) => (
          <FoundRow found={one} key={one.entry.id} />
        ))}
      </ul>
      {found.length > mostFound ? (
        <Text size="sm">{t("search.more", { count: mostFound })}</Text>
      ) : null}
    </>
  );
}
