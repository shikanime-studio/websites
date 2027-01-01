import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import type { ChosenFile } from "../lib/boites/picking";
import { useAtom } from "@effect/atom-react";
import { detailsOf, noDraft } from "@shikanime-studio/foundation/sending/draft";
import { everyoneIn } from "@shikanime-studio/foundation/sending/recipients";
import * as Machine from "@shikanime-studio/std/machine";
import { keepAlive, make } from "effect/reactivity/Atom";
import { next, Phase, PhaseEvent } from "../lib/phase";
import { useSendFiles } from "./useSendFiles";

// Kept while another page shows, such as the settings: an upload goes on.
const phaseAtom = keepAlive(
  Machine.make<Phase, PhaseEvent>({ initial: Phase.Idle(), next }),
);
const pickedAtom = keepAlive(make<readonly ChosenFile[]>([]));
const draftAtom = keepAlive(make<Draft>(noDraft));

/** What was chosen and written so far, whichever page shows. */
function useKeptForm() {
  const [phase, tell] = useAtom(phaseAtom);
  const [picked, setPicked] = useAtom(pickedAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  return {
    ...{ phase, tell, picked, draft, setDraft },
    choose: (files: readonly ChosenFile[]) => {
      setPicked(files);
      tell(PhaseEvent.Pick({ files }));
    },
    forget: () => {
      setPicked([]);
      setDraft(noDraft);
    },
  };
}
type KeptForm = ReturnType<typeof useKeptForm>;

/** Sends what is chosen, and forgets what nobody needs any more after that. */
function useUpload({ picked, draft, tell, setDraft, forget }: KeptForm) {
  const send = useSendFiles();
  return async () => {
    tell(PhaseEvent.Send());
    const event = await send(
      ...[picked, detailsOf(draft)],
      everyoneIn(draft.recipients),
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
 * link.
 */
export function useTransfertForm() {
  const form = useKeptForm();
  const { phase, tell, picked, draft, setDraft } = form;
  return {
    ...{ phase, picked, draft, setDraft },
    upload: useUpload(form),
    add: (files: readonly ChosenFile[]) => {
      if (files.length > 0) form.choose([...picked, ...files]);
    },
    remove: (index: number) => {
      form.choose(picked.filter((_, at) => at !== index));
    },
    again: () => {
      tell(PhaseEvent.Reset());
      form.forget();
    },
  };
}
