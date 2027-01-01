import type { Draft } from "@shikanime-studio/foundation/sending/draft";
import { useAtom, useAtomMount, useAtomSet } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { SendStep } from "@shikanime-studio/foundation/sending/files";
import * as Machine from "@shikanime-studio/std/machine";
import { addressesIn } from "@shikanime-studio/transfert-sdk/recipients";
import { Cause, Exit } from "effect";
import { Interrupt } from "effect/reactivity/Atom";
import { useState } from "react";
import {
  emailAgainAtom,
  keptAtom,
  makeLinkAtom,
} from "../../lib/transfert/make-link";
import { Making, MakingEvent, next } from "../../lib/transfert/making";

const makingAtom = () =>
  Machine.make<Making, MakingEvent>({
    initial: Making.Writing({ cause: null }),
    next,
  });

/** Making a link of the chosen photos. Closing the window ends it. */
export function useMakeLink(count: number) {
  useAtomMount(keptAtom);
  const language = useLanguage();
  const [ownAtom] = useState(makingAtom);
  const [making, tell] = useAtom(ownAtom);
  const make = useAtomSet(makeLinkAtom, { mode: "promiseExit" });
  const email = useAtomSet(emailAgainAtom, { mode: "promiseExit" });

  const makeLink = async (draft: Draft) => {
    const step = SendStep.Preparing({ done: 0, total: count });
    tell(MakingEvent.Start({ step }));
    const report = (step: SendStep) => tell(MakingEvent.Progress({ step }));
    const exit = await make({ draft, language, report });
    tell(
      Exit.match(exit, {
        onSuccess: (link) => MakingEvent.Finish({ link }),
        onFailure: (cause) =>
          Cause.hasInterruptsOnly(cause)
            ? MakingEvent.Stop()
            : MakingEvent.Fail({ cause }),
      }),
    );
  };
  return {
    making,
    makeLink,
    stop: () => {
      tell(MakingEvent.Stop());
      void make(Interrupt);
    },
    /** Tries again with those who got nothing. */
    emailAgain: async (id: string, to: readonly string[]) => {
      const { addresses } = addressesIn(to.join(" "));
      const exit = await email({ id, addresses, language });
      if (Exit.isSuccess(exit))
        tell(MakingEvent.Email({ recipients: exit.value }));
    },
  };
}
