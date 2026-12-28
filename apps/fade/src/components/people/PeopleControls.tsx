import type { PeopleMask, PeoplePart } from "@shikanime-studio/images";
import {
  CheckboxList,
  CheckboxListItem,
} from "@astryxdesign/core/CheckboxList";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { FaceParts, PeopleParts, PhotoParts } from "@shikanime-studio/images";
import { ModelUnavailable } from "@shikanime-studio/people";
import { Cause, Schema } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import {
  hasNoGpuAtom,
  selectedPeopleAtom,
} from "../../lib/photos/gallery-atoms";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";
import { FindAgain } from "./FindAgain";

const Everyone = "everyone";

/** Which people a step is for, and what of them. */
export function PeopleControls({
  mask,
  onChange,
}: {
  mask: PeopleMask;
  onChange: (mask: PeopleMask) => void;
}) {
  const t = useWords();
  const isOn = useAtomValue(hasPeopleAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const result = useAtomValue(selectedPeopleAtom);
  const status = useId();
  const isDisabled = !isOn || hasNoGpu;
  const count = AsyncResult.getOrElse(result, () => null)?.count;
  const { person, parts } = mask;
  // One that is asked for stays in the list, whether it was found or not.
  const listed = Math.max(count ?? 0, person === null ? 0 : person + 1);

  const said = () => {
    if (!isOn) return t("people.off");
    if (hasNoGpu) return t("people.noGpu");
    if (AsyncResult.isFailure(result) && !result.waiting) {
      return Cause.squash(result.cause) instanceof ModelUnavailable
        ? t("people.noModel")
        : t("people.failed");
    }
    if (count === undefined) return t("people.finding");
    if (count === 0) return t("people.none");
    if (person !== null && person >= count) {
      return t("people.gone", { number: person + 1 });
    }
    return null;
  };
  const message = said();

  return (
    <div
      role="group"
      aria-label={t("people")}
      aria-describedby={message === null ? undefined : status}
      className="flex flex-col gap-3 max-md:portrait:gap-4"
    >
      {message !== null && (
        <Text type="supporting" id={status} role="status">
          {message}
        </Text>
      )}
      {!isDisabled && <FindAgain />}
      <Selector
        label={t("people.who")}
        size="sm"
        isDisabled={isDisabled}
        options={[
          { value: Everyone, label: t("people.everyone") },
          ...Array.from({ length: listed }, (_, index) => ({
            value: String(index),
            label: t("people.person", { number: index + 1 }),
          })),
        ]}
        value={person === null ? Everyone : String(person)}
        onChange={(value) =>
          onChange({
            ...mask,
            person: value === Everyone ? null : Number(value),
          })
        }
      />
      {(
        [
          ["people.what", PhotoParts],
          ["people.ofFace", FaceParts],
        ] as const
      ).map(([label, offered]) => (
        <CheckboxList
          key={label}
          label={t(label)}
          density="compact"
          isDisabled={isDisabled}
          value={offered.filter((part) => parts.includes(part))}
          onChange={(values) => {
            const isOffered = Schema.is(Schema.Literals(offered));
            const isChosen = (part: PeoplePart) =>
              isOffered(part) ? values.includes(part) : parts.includes(part);
            onChange({ ...mask, parts: PeopleParts.filter(isChosen) });
          }}
        >
          {offered.map((part) => (
            <CheckboxListItem
              key={part}
              label={t(`people.${part}`)}
              value={part}
            />
          ))}
        </CheckboxList>
      ))}
    </div>
  );
}
