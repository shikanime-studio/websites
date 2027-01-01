import type { PeopleMask, PeoplePart } from "@shikanime-studio/images";
import {
  CheckboxList,
  CheckboxListItem,
} from "@astryxdesign/core/CheckboxList";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtomValue } from "@effect/atom-react";
import {
  FaceParts,
  HandParts,
  PeopleParts,
  PhotoParts,
} from "@shikanime-studio/images";
import { Schema } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId } from "react";
import { usePeopleStatus } from "../../hooks/people/usePeopleStatus";
import { useWords } from "../../i18n/messages";
import { hasHands } from "../../lib/people/people";
import {
  hasNoGpuAtom,
  selectedPeopleAtom,
} from "../../lib/photos/gallery-atoms";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";
import { FindAgain } from "./FindAgain";
import { PeopleMessage } from "./PeopleMessage";

const Everyone = "everyone";

/** The parts to choose from, a list at a time. */
const Lists = [
  { label: "people.what", offered: PhotoParts },
  { label: "people.ofFace", offered: FaceParts },
  { label: "people.ofHands", offered: HandParts },
] as const;

interface PeopleControlsProps {
  mask: PeopleMask;
  onChange: (mask: PeopleMask) => void;
}

type ChoiceProps = PeopleControlsProps & { isDisabled: boolean };

/** Which people a step is for, and what of them. */
export function PeopleControls({ mask, onChange }: PeopleControlsProps) {
  const t = useWords();
  const isOn = useAtomValue(hasPeopleAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const status = useId();
  const extra = hasHands(mask.parts) ? "hands" : null;
  const message = usePeopleStatus(mask.person, extra, mask.parts);
  const choice = { mask, onChange, isDisabled: !isOn || hasNoGpu };
  return (
    <div
      role="group"
      aria-label={t("people.who")}
      aria-describedby={message === null ? undefined : status}
      className="flex flex-col gap-3 max-md:portrait:gap-4"
    >
      {message !== null && <PeopleMessage id={status} message={message} />}
      {!choice.isDisabled && <FindAgain extra={extra} />}
      <PersonChoice {...choice} />
      {Lists.map((list) => (
        <PartChoice key={list.label} {...choice} {...list} />
      ))}
    </div>
  );
}

function PersonChoice({ mask, onChange, isDisabled }: ChoiceProps) {
  const t = useWords();
  const { person } = mask;
  const count = AsyncResult.getOrElse(
    useAtomValue(selectedPeopleAtom),
    () => null,
  )?.count;
  // One that is asked for stays in the list, whether it was found or not.
  const listed = Math.max(count ?? 0, person === null ? 0 : person + 1);
  return (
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
        onChange({ ...mask, person: value === Everyone ? null : Number(value) })
      }
    />
  );
}

/** Changes those of its own list, and leaves the others as they are. */
function PartChoice({
  mask,
  onChange,
  isDisabled,
  label,
  offered,
}: ChoiceProps & (typeof Lists)[number]) {
  const t = useWords();
  const { parts } = mask;
  const isOffered = Schema.is(Schema.Literals(offered));
  const choose = (values: readonly string[]) => {
    const isChosen = (part: PeoplePart) =>
      isOffered(part) ? values.includes(part) : parts.includes(part);
    onChange({ ...mask, parts: PeopleParts.filter(isChosen) });
  };
  return (
    <CheckboxList
      label={t(label)}
      density="compact"
      isDisabled={isDisabled}
      value={offered.filter((part) => parts.includes(part))}
      onChange={choose}
    >
      {offered.map((part) => (
        <CheckboxListItem key={part} label={t(`people.${part}`)} value={part} />
      ))}
    </CheckboxList>
  );
}
