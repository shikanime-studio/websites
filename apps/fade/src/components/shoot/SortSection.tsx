import type { Kind } from "../../lib/shoot/shoot";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomMount, useAtomSet, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { failureOf } from "../../lib/failures";
import { toolIcon } from "../../lib/icons";
import { faultsOf } from "../../lib/shoot/faults";
import {
  rememberShootAtom,
  sortedShootAtom,
  sortingAtom,
} from "../../lib/shoot/findings-atoms";
import { outOfHundred } from "../../lib/shoot/quality";
import { Kinds } from "../../lib/shoot/shoot";
import { chooseKindAtom, shownFindingsAtom } from "../../lib/shoot/shoot-atoms";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { ShootCheck } from "./ShootCheck";
import { Suggestions } from "./Suggestions";

/** Finds what spoils photos, and chooses those that are worth keeping. */
export function SortSection() {
  const t = useWords();
  useAtomMount(rememberShootAtom);
  return (
    <CollapsibleSection
      title={t("sort")}
      id="sidebarSectionCollapsedSort"
      icon={toolIcon("sort")}
    >
      <div className="flex flex-col gap-3 max-md:portrait:gap-4">
        <ShootCheck />
        <Suggestions />
        <KindList />
        <ShownVerdict />
      </div>
    </CollapsibleSection>
  );
}

/** How many there are of each kind. Pressing one chooses them. */
function KindList() {
  const t = useWords();
  const sorted = useAtomValue(sortedShootAtom);
  const sorting = useAtomValue(sortingAtom);
  const choose = useAtomSet(chooseKindAtom);
  if (AsyncResult.isFailure(sorting)) {
    return (
      <Text type="supporting" role="alert">
        {t(failureOf(sorting.cause))}
      </Text>
    );
  }
  if (!sorted) return null;
  const { sets } = sorted.by;
  const label = (kind: Kind) =>
    t(`sort.${kind}`, { count: sorted.by[kind].length, sets: sets.length });
  return (
    <div
      role="group"
      aria-label={t("sort.kinds")}
      className="flex flex-col gap-2"
    >
      <Text type="supporting">{t("sort.choose")}</Text>
      {Kinds.map((kind) => (
        <Button
          key={kind}
          label={label(kind)}
          size="sm"
          variant="secondary"
          isDisabled={sorted.by[kind].length === 0}
          onClick={() => choose(kind)}
        />
      ))}
      <Text type="supporting">{t("sort.bestHow")}</Text>
    </div>
  );
}

/** What was found in the photo on screen. */
function ShownVerdict() {
  const t = useWords();
  const shown = useAtomValue(shownFindingsAtom);
  if (!shown) return null;
  const { findings, others, quality } = shown;
  const said = [
    ...faultsOf(findings).map(({ words }) => t(words)),
    ...(others > 0 ? [t("sort.isLike", { count: others })] : []),
  ];
  return (
    <div
      role="group"
      aria-label={t("sort.this")}
      className="flex flex-col gap-1"
    >
      <Text type="supporting">{t("sort.this")}</Text>
      {(said.length > 0 ? said : [t("sort.fine")]).map((line) => (
        <Text key={line} as="p">
          {line}
        </Text>
      ))}
      {quality !== undefined && (
        <Text as="p">
          {t("sort.quality", { quality: outOfHundred(quality) })}
        </Text>
      )}
    </div>
  );
}
