import type { Draft, Making, Subject } from "../../lib/making/drafts";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useNavigate } from "@tanstack/react-router";
import { Interrupt } from "effect/reactivity/Atom";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { lastDraft, NotMaking, undone } from "../../lib/making/drafts";
import { askChangeAtom, makingAtom } from "../../lib/making/making-atoms";

/** The version of a module that was asked for last, and not kept yet. */
export const useDraft = (module: string): Draft | undefined =>
  lastDraft(useAtomValue(makingAtom(module)));

interface MakingEffect {
  readonly making: Making;
  readonly ask: (text: string) => void;
  readonly stop: () => void;
  readonly undo: () => void;
  readonly keep: (draft: Draft) => void;
}

/** Changes a module by asking, and keeps what came of it. */
export function useMaking(module: string, subject: Subject): MakingEffect {
  const language = useLanguage();
  const navigate = useNavigate();
  const [making, setMaking] = useAtom(makingAtom(module));
  const ask = useAtomSet(askChangeAtom(module));
  const dispatch = useAtomSet(effectActionAtom);

  const keep = ({ source, tried: { effect, shown = {} } }: Draft) => {
    const key = subject.key ?? crypto.randomUUID();
    dispatch({ _tag: "keep", key, source, effect, shown });
    setMaking(NotMaking);
    if (subject.key !== undefined) return;
    // It is another module from here on, with a page of its own.
    void navigate({
      ...{ to: "/modules/$module", params: { module: key } },
      search: (before) => before,
    });
  };

  return {
    making,
    ask: (text) => ask({ text, language, subject }),
    stop: () => ask(Interrupt),
    undo: () => setMaking(undone),
    keep,
  };
}
