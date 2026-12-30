import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import type { Handed } from "../lib/handover/handovers";
import { useAtom } from "@effect/atom-react";
import { detailsOf, noDraft } from "@shikanime-studio/foundation/sending/draft";
import { addressesIn } from "@shikanime-studio/transfert-sdk/recipients";
import { useNavigate } from "@tanstack/react-router";
import { Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { useEffect, useEffectEvent } from "react";
import { handedAtom } from "../lib/handover/handover-atoms";
import { eraseOld } from "../lib/handover/handovers";
import { Phase, reduce } from "../lib/phase";
import { useSendFiles } from "./useSendFiles";

// Kept while another page shows, such as the settings: an upload goes on.
const phaseAtom = keepAlive(make<Phase>(Phase.Idle()));
const pickedAtom = keepAlive(make<readonly File[]>([]));
const draftAtom = keepAlive(make<Draft>(noDraft));

/**
 * The files that someone is about to send and what they say of them, up to the
 * link. What another app handed over, if anything, is in place from the start.
 */
export function useTransfertForm(maxBytes: number, arrived: Handed | null) {
  const [phase, setPhase] = useAtom(phaseAtom);
  const [picked, setPicked] = useAtom(pickedAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  const [handed, setHanded] = useAtom(handedAtom);
  const send = useSendFiles();
  const navigate = useNavigate({ from: "/" });

  const choose = (files: readonly File[]) => {
    setPicked(files);
    setPhase((current) => reduce(current, { _tag: "pick", files, maxBytes }));
  };
  const forget = () => {
    setPicked([]);
    setDraft(noDraft);
    setHanded(null);
    // What it led to is done with, also for who loads the page again.
    void navigate({ search: {}, replace: true });
  };

  const take = useEffectEvent((next: Handed) => {
    if (next.files.length === 0 || handed?.id === next.id) return;
    if (phase._tag === "Uploading") return;
    setHanded(next);
    setDraft({ ...noDraft, title: next.title, message: next.message });
    setPicked(next.files);
    setPhase(
      reduce(Phase.Idle(), { _tag: "pick", files: next.files, maxBytes }),
    );
  });
  useEffect(() => {
    Effect.runFork(Effect.ignore(eraseOld(), { log: true }));
  }, []);
  useEffect(() => {
    if (arrived) take(arrived);
  }, [arrived]);

  return {
    ...{ phase, picked, draft, setDraft, handed },
    add: (files: readonly File[]) => {
      if (files.length > 0) choose([...picked, ...files]);
    },
    remove: (index: number) => {
      const left = picked.filter((_, at) => at !== index);
      choose(left);
      // Whatever is chosen next has nothing to do with the app.
      if (left.length === 0 && handed) forget();
    },
    again: () => {
      setPhase(Phase.Idle());
      forget();
    },
    upload: async () => {
      setPhase((current) => reduce(current, { _tag: "send" }));
      const event = await send(
        ...[picked, detailsOf(draft)],
        addressesIn(draft.recipients).addresses,
        handed?.id ?? null,
      );
      setPhase((current) => reduce(current, event));
      // They are in the list of what waits.
      if (event._tag === "wait") forget();
      // Nobody can read it any more once it is on its way.
      if (event._tag === "linkReady") setDraft(noDraft);
    },
  };
}
