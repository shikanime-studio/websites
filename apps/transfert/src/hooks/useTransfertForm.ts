import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import type { ChosenFile } from "../lib/boites/picking";
import type { Handed } from "../lib/handover/handovers";
import { useAtom } from "@effect/atom-react";
import { detailsOf, noDraft } from "@shikanime-studio/foundation/sending/draft";
import { everyoneIn } from "@shikanime-studio/foundation/sending/recipients";
import * as Machine from "@shikanime-studio/std/machine";
import { useNavigate } from "@tanstack/react-router";
import { Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { useEffect, useEffectEvent } from "react";
import { handedAtom } from "../lib/handover/handover-atoms";
import { eraseOld } from "../lib/handover/handovers";
import { next, Phase, PhaseEvent } from "../lib/phase";
import { useSendFiles } from "./useSendFiles";

// Kept while another page shows, such as the settings: an upload goes on.
const phaseAtom = keepAlive(
  Machine.make<Phase, PhaseEvent>({ initial: Phase.Idle(), next }),
);
const pickedAtom = keepAlive(make<readonly ChosenFile[]>([]));
const draftAtom = keepAlive(make<Draft>(noDraft));

/** Erases what was handed over long ago and never sent. */
const useEraseOld = () =>
  useEffect(() => {
    Effect.runFork(Effect.ignore(eraseOld(), { log: true }));
  }, []);

/** What was chosen and written so far, whichever page shows. */
function useKeptForm() {
  const [phase, tell] = useAtom(phaseAtom);
  const [picked, setPicked] = useAtom(pickedAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  const [handed, setHanded] = useAtom(handedAtom);
  const navigate = useNavigate({ from: "/" });
  return {
    ...{ phase, tell, picked, draft, setDraft, handed },
    choose: (files: readonly ChosenFile[]) => {
      setPicked(files);
      tell(PhaseEvent.Pick({ files }));
    },
    /** Starts again with what an app handed over. */
    take: (next: Handed) => {
      const { files, title, message } = next;
      setHanded(next);
      setDraft({ ...noDraft, title, message });
      setPicked(files);
      tell(PhaseEvent.Pick({ files }));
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
    if (!Phase.$is("Uploading")(phase)) take(next);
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
  tell,
  setDraft,
  forget,
}: KeptForm) {
  const send = useSendFiles();
  return async () => {
    tell(PhaseEvent.Send());
    const event = await send(
      ...[picked, detailsOf(draft)],
      everyoneIn(draft.recipients),
      handed?.id ?? null,
    );
    tell(event);
    // They are in the list of what waits.
    if (event._tag === "Wait") forget();
    // Nobody can read it any more once it is on its way.
    if (event._tag === "LinkReady") setDraft(noDraft);
  };
}

/**
 * The files that someone is about to send and what they say of them, up to the
 * link. What another app handed over, if anything, is in place from the start.
 */
export function useTransfertForm(arrived: Handed | null) {
  const form = useKeptForm();
  const { phase, tell, picked, draft, setDraft, handed } = form;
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
      tell(PhaseEvent.Reset());
      form.forget();
    },
  };
}
