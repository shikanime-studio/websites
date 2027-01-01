---
name: add-state
description:
  Use when something goes through states, such as sending, saving, waiting or
  trying again, or when a component or hook would get a second useState for one
  thing.
---

# Add a state

First see what kind it is:

| It is                                         | It goes in                                       |
| --------------------------------------------- | ------------------------------------------------ |
| what someone looks at: a tab, a window         | the address, with the skill `add-page`           |
| an answer that is read                        | its atom, which has an `AsyncResult`. Show it with `Loaded` |
| something pressed, then done or failed        | `useChange`, or `useTask` for words on the page  |
| what is typed, or whether a menu is open      | `useState`                                       |
| more states than that, or more that moves them | a machine, as below                              |

## A machine

1. Write `src/lib/<subject>/<name>.ts` with the states, the events and `next`.
2. Hold it in one atom.
3. Test `next` over generated events, in `<name>.spec.ts` beside it.
4. Let the hook only pass events on, and the component only read.

```ts
import * as Machine from "@shikanime-studio/std/machine";
import { Data } from "effect";

export type Phase = Data.TaggedEnum<{
  Chosen: { readonly count: number };
  Done: { readonly link: string };
}>;
export const Phase = Data.taggedEnum<Phase>();

export type PhaseEvent = Data.TaggedEnum<{
  Pick: { readonly count: number };
  LinkReady: { readonly link: string };
}>;
export const PhaseEvent = Data.taggedEnum<PhaseEvent>();

/** Every event leads to a phase, from every phase. */
export const next = (_phase: Phase, event: PhaseEvent): Phase =>
  PhaseEvent.$match(event, {
    Pick: ({ count }) => Phase.Chosen({ count }),
    LinkReady: ({ link }) => Phase.Done({ link }),
  });

export const phaseAtom = Machine.make<Phase, PhaseEvent>({
  initial: Phase.Chosen({ count: 0 }),
  next,
});
```

A component reads it with `useAtomValue(phaseAtom)`, and moves it with
`useAtomSet(phaseAtom)`, which takes an event.

Copy `apps/transfert/src/lib/phase.ts` for a machine, and
`apps/accounts/src/lib/credit/arrival.ts` for one that waits and gives up.

## Rules

- **States** — A state has what is only there while it lasts, such as the link
  once files are sent. One that is stored or sent is a `Schema.TaggedUnion`
- **Events** — `next` answers for every state, and only computes
- **Never twice** — An `AsyncResult` is a state already. Do not copy it into
  another one, and do not keep `isSending` beside it
- **Over time** — Waiting, asking again and giving up are an `Effect` in an atom,
  which ends once nothing reads it, and not timers in a `useEffect`
- **Read** — With `$match` where each state shows something else, and `$is` for
  one of them
- **Its own** — What several parts of a page each have one of gets an atom each,
  with `family` by an id. Otherwise all of them wait when one does
- **Never a function** — `useAtomSet` calls a function that it is given, as
  `useState` does. Give an atom an `Effect` in its place
- **Without atoms** — `packages/design`, and with it the pages of
  shikanime.studio and Hakurei, has the same states and `next`, but React holds
  them. Atoms would add 46 kB to a page that has none
