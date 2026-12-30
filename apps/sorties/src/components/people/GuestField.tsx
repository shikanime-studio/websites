import type { GuestItem } from "../../lib/people/guests";
import type { Guest } from "../../lib/sortie/sharing";
import { useToast } from "@astryxdesign/core/Toast";
import { Tokenizer } from "@astryxdesign/core/Tokenizer";
import { NobodyFound } from "@shikanime-studio/accounts-sdk/people";
import { Cause, Exit, Option } from "effect";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useGuestSource } from "../../hooks/useGuestSource";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { guestItem, guestsOf, withGuests } from "../../lib/people/guests";
import { GUESTS_OPEN } from "../../lib/sortie/page-search";
import { parseGuestInput } from "../../lib/sortie/sharing";
import { invitePerson } from "../../rpc/client";
import { Connect } from "../delivery/Connect";
import { GuestLine } from "./GuestLine";

/** As many as a sortie takes. */
const MOST = 20;

/** Whom to invite: people from earlier sorties, of the studio, or any address. */
export function GuestField({
  value,
  onChange,
  unfinished,
  onUnfinished,
  picked,
  onPicked,
}: {
  value: readonly Guest[];
  onChange: (next: (guests: readonly Guest[]) => readonly Guest[]) => void;
  /** What was typed and names nobody. The form is not sent without a word. */
  unfinished: string;
  onUnfinished: (text: string) => void;
  /** Those who were picked, until Accounts tells their address. */
  picked: readonly GuestItem[];
  onPicked: (next: (picked: readonly GuestItem[]) => GuestItem[]) => void;
}) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const { source, isRefused } = useGuestSource();
  const connectRef = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  // A new field is an empty one: the text belongs to the field itself.
  const [round, setRound] = useState(0);

  function add(guests: readonly Guest[]) {
    onChange((now) => withGuests(now, guests).slice(0, MOST));
    setTyped("");
    onUnfinished("");
  }

  async function pick(item: GuestItem) {
    if (item.auxiliaryData?.kind !== "studio") {
      add(guestsOf(item));
      return;
    }
    add([]);
    onPicked((others) => [...others, item]);
    const { id: person, name } = item.auxiliaryData.person;
    const answer = await invitePerson(person);
    onPicked((all) => all.filter((each) => each !== item));
    if (Exit.isSuccess(answer)) {
      onChange((now) => withGuests(now, [answer.value]).slice(0, MOST));
      return;
    }
    const isGone = Option.exists(
      Cause.findErrorOption(answer.cause),
      (error) => error instanceof NobodyFound,
    );
    toast({
      body: isGone ? t("guest.gone", { name }) : why(answer.cause),
      type: "error",
    });
  }

  /** An address that was typed and not picked counts too. */
  function finish(event: React.FocusEvent) {
    const next = event.relatedTarget;
    if (next instanceof HTMLElement && next.role === "option") return;
    // What is said of the text would move the button away from the finger.
    if (connectRef.current?.contains(next)) return;
    const { guests, invalid } = parseGuestInput(typed);
    if (guests.length > 0 && invalid.length === 0) {
      add(guests);
      setRound((current) => current + 1);
      return;
    }
    onUnfinished(typed.trim());
  }

  /** Leaving the page does not always leave the field first. */
  const keepTyped = useEffectEvent(() => {
    const { guests, invalid } = parseGuestInput(typed);
    if (guests.length > 0 && invalid.length === 0) add(guests);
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
    <>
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
            void pick(change.item);
            return;
          }
          onChange(() => items.flatMap(guestsOf));
        }}
        onChangeQuery={setTyped}
        placeholder={t("form.guestsPlaceholder")}
        renderItem={(item) => <GuestLine item={item} />}
        searchSource={source}
        {...(unfinished
          ? {
              status: {
                type: "error" as const,
                message: t("form.guestsInvalid", { list: unfinished }),
              },
            }
          : {})}
        value={[...value.map((guest) => guestItem(guest)), ...picked]}
      />
      {isRefused ? (
        <div ref={connectRef}>
          <Connect
            access="people"
            hint={t("guest.connectHint")}
            label={t("guest.connect")}
            backTo={GUESTS_OPEN}
          />
        </div>
      ) : null}
    </>
  );
}
