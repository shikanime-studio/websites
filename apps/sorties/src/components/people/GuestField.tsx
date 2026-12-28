import type { SearchSource } from "@astryxdesign/core/Typeahead";
import type { GuestItem } from "../../lib/people/guests";
import type { Invitee } from "../../lib/sortie/sharing";
import { Tokenizer } from "@astryxdesign/core/Tokenizer";
import { TypeaheadItem } from "@astryxdesign/core/Typeahead";
import { useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { useWords } from "../../i18n/messages";
import { knownPeopleAtom } from "../../lib/atoms";
import {
  everyone,
  findGuests,
  guestItem,
  withGuests,
} from "../../lib/people/guests";
import { parseInviteeInput } from "../../lib/sortie/sharing";

/** As many as a sortie takes. */
const MOST = 20;

/** Whom to invite: people from earlier sorties, or any address. */
export function GuestField({
  value,
  onChange,
  unfinished,
  onUnfinished,
}: {
  value: readonly Invitee[];
  onChange: (guests: readonly Invitee[]) => void;
  /** What was typed and names nobody. The form is not sent without a word. */
  unfinished: string;
  onUnfinished: (text: string) => void;
}) {
  const t = useWords();
  const result = useAtomValue(knownPeopleAtom);
  const [typed, setTyped] = useState("");
  // A new field is an empty one: the text belongs to the field itself.
  const [round, setRound] = useState(0);

  const source = useMemo((): SearchSource<GuestItem> => {
    const known = getOrElse(result, () => []);
    return {
      search: (text) => findGuests(text, known),
      bootstrap: () => everyone(known),
    };
  }, [result]);

  function add(guests: readonly Invitee[]) {
    onChange(withGuests(value, guests).slice(0, MOST));
    setTyped("");
    onUnfinished("");
  }

  /** An address that was typed and not picked counts too. */
  function finish(event: React.FocusEvent) {
    if (
      event.relatedTarget instanceof HTMLElement &&
      event.relatedTarget.role === "option"
    ) {
      return;
    }
    const { invitees, invalid } = parseInviteeInput(typed);
    if (invitees.length > 0 && invalid.length === 0) {
      add(invitees);
      setRound((current) => current + 1);
      return;
    }
    onUnfinished(typed.trim());
  }

  /** Leaving the page does not always leave the field first. */
  const keepTyped = useEffectEvent(() => {
    const { invitees, invalid } = parseInviteeInput(typed);
    if (invitees.length > 0 && invalid.length === 0) add(invitees);
  });
  useEffect(() => {
    const keep = () => {
      keepTyped();
    };
    window.addEventListener("pagehide", keep);
    return () => {
      window.removeEventListener("pagehide", keep);
      keep();
    };
  }, []);

  return (
    <Tokenizer<GuestItem>
      key={round}
      debounceMs={0}
      description={t("form.guestsHint")}
      emptySearchResultsText={t("form.guestsNone")}
      hasEntriesOnFocus
      isOptional
      label={t("form.guests")}
      maxEntries={MOST}
      // As wide as the field: a long address is cut, not the list.
      menuWidth={0}
      onBlur={finish}
      onChange={(items, change) => {
        if (change.type === "add") {
          add(change.item.auxiliaryData?.guests ?? []);
          return;
        }
        onChange(items.flatMap((item) => item.auxiliaryData?.guests ?? []));
      }}
      onChangeQuery={setTyped}
      placeholder={t("form.guestsPlaceholder")}
      renderItem={(item) => {
        const { kind = "new", guests = [] } = item.auxiliaryData ?? {};
        const [guest] = guests;
        return (
          <TypeaheadItem
            description={
              kind === "new" || !guest
                ? t("guest.new")
                : t(`guest.${kind}`, { email: guest.email })
            }
            item={item}
          />
        );
      }}
      searchSource={source}
      {...(unfinished
        ? {
            status: {
              type: "error" as const,
              message: t("form.guestsInvalid", { list: unfinished }),
            },
          }
        : {})}
      value={value.map((guest) => guestItem(guest))}
    />
  );
}
