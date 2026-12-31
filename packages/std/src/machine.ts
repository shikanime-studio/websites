import * as Atom from "effect/reactivity/Atom";

/** The states that something goes through, and what moves it from one on. */
export interface Machine<State, Event> {
  readonly initial: State;
  /** Every event leads to a state, from every state. It only computes. */
  readonly next: (state: State, event: Event) => State;
}

/** An atom that holds a state. It is set to an event, never to a state. */
export const make = <State, Event>({
  initial,
  next,
}: Machine<State, Event>): Atom.Writable<State, Event> => {
  // Apart, as `keepAlive` and the like copy an atom: a machine that read itself
  // would read the one that it was copied from.
  const stateAtom = Atom.writable(
    () => initial,
    (context, state: State) => context.setSelf(state),
  );
  return Atom.writable(
    (get) => get(stateAtom),
    (context, event) =>
      context.set(stateAtom, next(context.get(stateAtom), event)),
  );
};
