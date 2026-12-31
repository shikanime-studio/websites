import type { GuestItem } from "../lib/people/guests";
import type { Guest } from "../lib/sortie/sharing";
import { useToast } from "@astryxdesign/core/Toast";
import { NobodyFound } from "@shikanime-studio/accounts-sdk/people";
import { Cause, Exit, Option } from "effect";
import { useEffect, useEffectEvent, useState } from "react";
import { useWords } from "../i18n/messages";
import { guestsOf, withGuests } from "../lib/people/guests";
import { parseGuestInput } from "../lib/sortie/sharing";
import { invitePerson } from "../rpc/client";
import { useWhy } from "./useWhy";

/** As many as a sortie takes. */
export const MostGuests = 20;

export interface GuestPicks {
  onChange: (next: (guests: readonly Guest[]) => readonly Guest[]) => void;
  /** What was typed and names nobody. The form is not sent without a word. */
  onUnfinished: (text: string) => void;
  /** Those who were picked, until Accounts tells their address. */
  onPicked: (next: (picked: readonly GuestItem[]) => GuestItem[]) => void;
}

type Studio = Extract<
  NonNullable<GuestItem["auxiliaryData"]>,
  { kind: "studio" }
>["person"];

const joined = (now: readonly Guest[], guests: readonly Guest[]) =>
  withGuests(now, guests).slice(0, MostGuests);

/** The addresses that were typed, or none while something in it is not one. */
function addressesIn(typed: string): readonly Guest[] {
  const { guests, invalid } = parseGuestInput(typed);
  return invalid.length === 0 ? guests : [];
}

/** Asks Accounts for the address of someone who was picked, and adds it. */
function useInvite({ onChange, onPicked }: GuestPicks) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  return async (item: GuestItem, { id, name }: Studio) => {
    onPicked((others) => [...others, item]);
    const answer = await invitePerson(id);
    onPicked((all) => all.filter((each) => each !== item));
    if (Exit.isSuccess(answer)) {
      onChange((now) => joined(now, [answer.value]));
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
  };
}

/** Runs it as the page is left, which does not always leave a field first. */
function useOnLeaving(keep: () => void) {
  const onLeave = useEffectEvent(keep);
  useEffect(() => {
    const leave = () => {
      onLeave();
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);
}

/** What typing and picking in the field of guests does to the list. */
export function useGuestPicks(picks: GuestPicks) {
  const { onChange, onUnfinished } = picks;
  const invite = useInvite(picks);
  const [typed, setTyped] = useState("");
  // A new field is an empty one: the text belongs to the field itself.
  const [round, setRound] = useState(0);

  const add = (guests: readonly Guest[]) => {
    onChange((now) => joined(now, guests));
    setTyped("");
    onUnfinished("");
  };
  /** An address that was typed and not picked counts too. */
  const addTyped = (): boolean => {
    const guests = addressesIn(typed);
    if (guests.length > 0) add(guests);
    return guests.length > 0;
  };
  useOnLeaving(addTyped);

  return {
    round,
    setTyped,
    pick: (item: GuestItem) => {
      add(guestsOf(item));
      const { auxiliaryData } = item;
      if (auxiliaryData?.kind === "studio") {
        void invite(item, auxiliaryData.person);
      }
    },
    finish: () => {
      if (addTyped()) setRound((current) => current + 1);
      else onUnfinished(typed.trim());
    },
  };
}
