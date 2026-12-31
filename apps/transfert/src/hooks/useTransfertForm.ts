import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import type { ChosenFile } from "../lib/boites/picking";
import type { Handed } from "../lib/handover/handovers";
import { useAtom } from "@effect/atom-react";
import { detailsOf, noDraft } from "@shikanime-studio/foundation/sending/draft";
import { everyoneIn } from "@shikanime-studio/foundation/sending/recipients";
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
const pickedAtom = keepAlive(make<readonly ChosenFile[]>([]));
const draftAtom = keepAlive(make<Draft>(noDraft));

/** Erases what was handed over long ago and never sent. */
const useEraseOld = () =>
  useEffect(() => {
    Effect.runFork(Effect.ignore(eraseOld(), { log: true }));
  }, []);

/** What was chosen and written so far, whichever page shows. */
function useKeptForm(maxBytes: number) {
  const [phase, setPhase] = useAtom(phaseAtom);
  const [picked, setPicked] = useAtom(pickedAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  const [handed, setHanded] = useAtom(handedAtom);
  const navigate = useNavigate({ from: "/" });
  return {
    ...{ phase, setPhase, picked, draft, setDraft, handed },
    choose: (files: readonly ChosenFile[]) => {
      setPicked(files);
      setPhase((current) => reduce(current, { _tag: "pick", files, maxBytes }));
    },
    /** Starts again with what an app handed over. */
    take: (next: Handed) => {
      const { files, title, message } = next;
      setHanded(next);
      setDraft({ ...noDraft, title, message });
      setPicked(files);
      setPhase(reduce(Phase.Idle(), { _tag: "pick", files, maxBytes }));
    },
    forget: () => {
      setPicked([]);
      setDraft(noDraft);
      setHanded(null);
      // What it led to is done with, also for who loads the page again.
      void navigate({ search: {}, replace: true });
    },
  };
}
type KeptForm = ReturnType<typeof useKeptForm>;

/** Takes what an app handed over, unless it is there or an upload goes on. */
function useArrival(arrived: Handed | null, { handed, phase, take }: KeptForm) {
  const arrive = useEffectEvent((next: Handed) => {
    if (next.files.length === 0 || handed?.id === next.id) return;
    if (phase._tag !== "Uploading") take(next);
  });
  useEffect(() => {
    if (arrived) arrive(arrived);
  }, [arrived]);
}

/** Sends what is chosen, and forgets what nobody needs any more after that. */
function useUpload({
  picked,
  draft,
  handed,
  setPhase,
  setDraft,
  forget,
}: KeptForm) {
  const send = useSendFiles();
  return async () => {
    setPhase((current) => reduce(current, { _tag: "send" }));
    const event = await send(
      ...[picked, detailsOf(draft)],
      everyoneIn(draft.recipients),
      handed?.id ?? null,
    );
    setPhase((current) => reduce(current, event));
    // They are in the list of what waits.
    if (event._tag === "wait") forget();
    // Nobody can read it any more once it is on its way.
    if (event._tag === "linkReady") setDraft(noDraft);
  };
}

/**
 * The files that someone is about to send and what they say of them, up to the
 * link. What another app handed over, if anything, is in place from the start.
 */
export function useTransfertForm(maxBytes: number, arrived: Handed | null) {
  const form = useKeptForm(maxBytes);
  const { phase, setPhase, picked, draft, setDraft, handed } = form;
  useEraseOld();
  useArrival(arrived, form);
  return {
    ...{ phase, picked, draft, setDraft, handed },
    upload: useUpload(form),
    add: (files: readonly ChosenFile[]) => {
      if (files.length > 0) form.choose([...picked, ...files]);
    },
    remove: (index: number) => {
      const left = picked.filter((_, at) => at !== index);
      form.choose(left);
      // Whatever is chosen next has nothing to do with the app.
      if (left.length === 0 && handed) form.forget();
    },
    again: () => {
      setPhase(Phase.Idle());
      form.forget();
    },
  };
}
