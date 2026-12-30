import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import {
  countBesides,
  Facets,
  NoFilter,
  Undone,
  viewOf,
  withTrait,
  withUndone,
  withView,
} from "../../lib/library/filter";
import { filterAtom } from "../../lib/library/shown-atoms";
import { sortedShootAtom } from "../../lib/shoot/findings-atoms";
import { OrderChoice } from "./OrderChoice";
import { StarsFilter } from "./StarsFilter";

/** The groups of traits that no tab and no other part of this has. */
const Shown = ["found", "types"] as const;

/** What photos can be told apart by, besides the tabs over them. */
export function FilterForm() {
  const t = useWords();
  const isPhone = useIsPhone();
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
      {isPhone && <OrderChoice />}
      <StarsFilter />
      <UndoneFilter />
      {Shown.map((facet) => (
        <TraitsFilter key={facet} facet={facet} />
      ))}
      <Button
        isDisabled={countBesides(filter) === 0}
        label={t("filter.clear")}
        onClick={() => setFilter(withView(NoFilter, viewOf(filter)))}
        size="sm"
        variant="secondary"
        width="100%"
      />
    </div>
  );
}

/** What is not marked or not edited yet. */
function UndoneFilter() {
  const t = useWords();
  const [filter, setFilter] = useAtom(filterAtom);
  const title = t("filter.undone");
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-1">
      <Text type="supporting">{title}</Text>
      <div className="flex flex-wrap gap-1">
        {Undone.map((trait) => (
          <ToggleButton
            key={trait}
            isPressed={filter.traits.has(trait)}
            label={t(`filter.${trait}`)}
            onPressedChange={() => setFilter(withUndone(filter, trait))}
            size="sm"
          />
        ))}
      </div>
    </div>
  );
}

/** One group of traits, of which a photo has to have one. */
function TraitsFilter({ facet }: { facet: (typeof Shown)[number] }) {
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
