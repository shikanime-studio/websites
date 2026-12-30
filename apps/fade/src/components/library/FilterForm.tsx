import type { Facet } from "../../lib/library/filter";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import {
  countAsked,
  FacetNames,
  Facets,
  NoFilter,
  withTrait,
} from "../../lib/library/filter";
import { filterAtom } from "../../lib/library/shown-atoms";
import { sortedShootAtom } from "../../lib/shoot/findings-atoms";
import { StarsFilter } from "./StarsFilter";

/** Everything that photos can be told apart by. */
export function FilterForm() {
  const t = useWords();
  const [filter, setFilter] = useAtom(filterAtom);
  return (
    <div className="flex max-h-[65dvh] flex-col gap-3 overflow-y-auto">
      <TextInput
        label={t("filter.name")}
        size="sm"
        width="100%"
        value={filter.name}
        onChange={(name) => setFilter({ ...filter, name })}
      />
      <StarsFilter />
      {FacetNames.map((facet) => (
        <TraitsFilter key={facet} facet={facet} />
      ))}
      <Button
        isDisabled={countAsked(filter) === 0}
        label={t("filter.clear")}
        onClick={() => setFilter(NoFilter)}
        size="sm"
        variant="secondary"
        width="100%"
      />
    </div>
  );
}

/** One group of traits, of which a photo has to have one. */
function TraitsFilter({ facet }: { facet: Facet }) {
  const t = useWords();
  const [filter, setFilter] = useAtom(filterAtom);
  const isChecked = useAtomValue(sortedShootAtom) !== null;
  const isKnown = facet !== "found" || isChecked;
  const title = t(`filter.${facet}`);
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-1">
      <Text type="supporting">{title}</Text>
      <div className="flex flex-wrap gap-1">
        {Facets[facet].map((trait) => (
          <ToggleButton
            key={trait}
            isDisabled={!isKnown}
            isPressed={filter.traits.has(trait)}
            label={t(`filter.${trait}`)}
            onPressedChange={() => setFilter(withTrait(filter, trait))}
            size="sm"
          />
        ))}
      </div>
      {!isKnown && <Text type="supporting">{t("filter.checkFirst")}</Text>}
    </div>
  );
}
