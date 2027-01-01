import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomMount, useAtomValue } from "@effect/atom-react";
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
import {
  isShootKnownAtom,
  rememberShootAtom,
} from "../../lib/shoot/findings-atoms";
import { ShootCheck } from "../shoot/ShootCheck";
import { Suggestions } from "../shoot/Suggestions";
import { OrderChoice } from "./OrderChoice";
import { StarsFilter } from "./StarsFilter";

/**
 * What photos can be told apart by, besides the tabs over them. What is in them
 * is known once they are checked.
 */
export function FilterForm() {
  const t = useWords();
  const [filter, setFilter] = useAtom(filterAtom);
  const isChecked = useAtomValue(isShootKnownAtom);
  useAtomMount(rememberShootAtom);
  return (
    <div className="flex flex-col gap-3">
      <TextInput
        label={t("filter.name")}
        size="sm"
        width="100%"
        value={filter.name}
        onChange={(name) => setFilter({ ...filter, name })}
      />
      <OrderChoice />
      <StarsFilter />
      <UndoneFilter />
      <ShootCheck />
      <TraitsFilter facet="found" isKnown={isChecked} />
      <Suggestions />
      <TraitsFilter facet="types" />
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
function TraitsFilter({
  facet,
  isKnown = true,
}: {
  facet: "found" | "types";
  isKnown?: boolean;
}) {
  const t = useWords();
  const [filter, setFilter] = useAtom(filterAtom);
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
    </div>
  );
}
