import type { ErrorComponentProps } from "@tanstack/react-router";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { Atom } from "effect/reactivity/Atom";
import type { ReactNode } from "react";
import { RegistryContext } from "@effect/atom-react";
import { StudioNotYet, StudioTogether } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { CatchBoundary } from "@tanstack/react-router";
import { Cause, Effect } from "effect";
import { getResult } from "effect/reactivity/AtomRegistry";
import { createContext, Suspense, use } from "react";
import { NotLoaded } from "./NotLoaded";

type Read = Atom<AsyncResult<unknown, unknown>>;

interface PartProps {
  /** What stands there until it is read: a ring, or its outline. */
  waiting?: ReactNode;
  /** What is read in it with `useAtomSuspense`, to read it again. */
  reads?: readonly Read[];
  /** For a place with no room for words and a key, such as a small picture. */
  failed?: ReactNode;
  children: ReactNode;
}

interface Failing {
  reads: readonly Read[];
  failed: ReactNode;
}

/** What the router's boundary has no way to hand to what it shows. */
const FailingContext = createContext<Failing>({
  reads: [],
  failed: undefined,
});

/** A failed part stays failed until someone tries again. */
const neverReset = () => "part";

/**
 * A part of a page that waits until all that is read in it can show, and fails
 * by itself: the rest of the page stays. The title stays outside of it.
 */
export function Part({ waiting, reads = [], failed, children }: PartProps) {
  return (
    <FailingContext value={{ failed, reads }}>
      <CatchBoundary errorComponent={Failed} getResetKey={neverReset}>
        <StudioTogether waiting={waiting}>
          {/* The one that all others are made of. */}
          {/* eslint-disable-next-line studio/one-wait */}
          <Suspense fallback={<StudioNotYet />}>{children}</Suspense>
        </StudioTogether>
      </CatchBoundary>
    </FailingContext>
  );
}

function Failed({ error, reset }: ErrorComponentProps) {
  const { failed, reads } = use(FailingContext);
  const readAgain = useReadAgain(reads);
  const words = useStudioWords();
  if (failed !== undefined) return failed;
  return (
    <NotLoaded
      again={async () => {
        await readAgain();
        reset();
      }}
      cause={Cause.fail(error)}
      own={() => words.failedUnknown}
    />
  );
}

/** Ends once all of them have an answer, whichever it is. */
function useReadAgain(reads: readonly Read[]) {
  const registry = use(RegistryContext);
  const readAgain = (atom: Read) =>
    Effect.suspend(() => {
      registry.refresh(atom);
      return Effect.exit(getResult(registry, atom, { suspendOnWaiting: true }));
    });
  return () =>
    Effect.runPromise(
      Effect.forEach(reads, readAgain, {
        concurrency: "unbounded",
        discard: true,
      }),
    );
}
