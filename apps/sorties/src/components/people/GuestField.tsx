import type { GuestPicks } from "../../hooks/useGuestPicks";
import type { GuestItem } from "../../lib/people/guests";
import type { Guest } from "../../lib/sortie/sharing";
import { Tokenizer } from "@astryxdesign/core/Tokenizer";
import { useRef } from "react";
import { useGuestPicks } from "../../hooks/useGuestPicks";
import { useGuestSource } from "../../hooks/useGuestSource";
import { useWords } from "../../i18n/messages";
import { MostGuests } from "../../lib/inputs";
import { guestItem, guestsOf } from "../../lib/people/guests";
import { peoplePermission } from "../../lib/studio/studio";
import { Connect } from "../delivery/Connect";
import { GuestLine } from "./GuestLine";

interface GuestFieldProps extends GuestPicks {
  value: readonly Guest[];
  unfinished: string;
  picked: readonly GuestItem[];
}

const isOption = (next: EventTarget | null) =>
  next instanceof HTMLElement && next.role === "option";

/** Asks to be allowed to find people in Accounts. */
function ConnectPeople({ onAllowed }: { onAllowed: () => void }) {
  const t = useWords();
  return (
    <Connect
      hint={t("guest.connectHint")}
      label={t("guest.connect")}
      onAllowed={onAllowed}
      permission={peoplePermission}
    />
  );
}

/** Whom to invite: people from earlier sorties, of the studio, or any address. */
export function GuestField({
  value,
  unfinished,
  picked,
  ...picks
}: GuestFieldProps) {
  const t = useWords();
  const invalid = t("form.guestsInvalid", { list: unfinished });
  const { source, isRefused, tryAgain } = useGuestSource();
  const connectRef = useRef<HTMLDivElement>(null);
  const { round, setTyped, pick, finish } = useGuestPicks(picks);
  return (
    <>
      <Tokenizer<GuestItem>
        key={round}
        debounceMs={0}
        description={t("form.guestsHint")}
        emptySearchResultsText={t("form.guestsNone")}
        hasEntriesOnFocus
        isOptional
        label={t("form.guests")}
        maxEntries={MostGuests}
        // As wide as the field: a long address is cut, not the list.
        menuWidth={0}
        onBlur={({ relatedTarget: next }) => {
          // What is said of the text would move the button from the finger.
          if (isOption(next) || connectRef.current?.contains(next)) return;
          finish();
        }}
        onChange={(items, change) => {
          if (change.type === "add") pick(change.item);
          else picks.onChange(() => items.flatMap(guestsOf));
        }}
        onChangeQuery={setTyped}
        placeholder={t("form.guestsPlaceholder")}
        renderItem={(item) => <GuestLine item={item} />}
        searchSource={source}
        {...(unfinished && { status: { type: "error", message: invalid } })}
        value={[...value.map((guest) => guestItem(guest)), ...picked]}
      />
      {isRefused ? (
        <div ref={connectRef}>
          <ConnectPeople onAllowed={tryAgain} />
        </div>
      ) : null}
    </>
  );
}
