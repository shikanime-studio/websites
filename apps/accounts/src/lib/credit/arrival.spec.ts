import type { CreditEntry } from "@shikanime-studio/accounts-sdk/own-credit";
import { paymentEntryId } from "@shikanime-studio/accounts-sdk/own-credit";
import { writable } from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Arrival, arrivals } from "./arrival";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const often = 3000;
const patience = 20 * often;

const entryOf = (session: string): CreditEntry => ({
  id: paymentEntryId(session),
  reason: "added",
  amountMicros: 1,
  at: 0,
});

/** The credit of a server, which counts how often it is read. */
function credit() {
  const server = { entries: [] as readonly CreditEntry[], asked: 0 };
  const entriesAtom = writable(
    () => {
      server.asked += 1;
      return server.entries;
    },
    (context, entries: readonly CreditEntry[]) => context.setSelf(entries),
  );
  return { server, entriesAtom };
}

/** Someone comes back from Stripe, and waits. */
function comeBack(session: string) {
  const { server, entriesAtom } = credit();
  const registry = AtomRegistry.make();
  const arrivalAtom = arrivals({ entriesAtom, often, patience })(session);
  registry.mount(arrivalAtom);
  return {
    server,
    shown: () => registry.get(arrivalAtom),
    leave: () => registry.dispose(),
  };
}

const session = fc.uuid();

it("waits for the payment, and asks no more once it is there", async () => {
  await fc.assert(
    fc.asyncProperty(
      ...[session, session, fc.nat({ max: patience - 2 * often })],
      async (session, other, after) => {
        fc.pre(session !== other);
        const { server, shown, leave } = comeBack(session);
        server.entries = [entryOf(other)];
        await vi.advanceTimersByTimeAsync(after);
        expect(shown()).toEqual(Arrival.Arriving());
        server.entries = [entryOf(session), entryOf(other)];
        await vi.advanceTimersByTimeAsync(often);
        expect(shown()).toEqual(Arrival.None());
        const { asked } = server;
        await vi.advanceTimersByTimeAsync(patience);
        expect(server.asked).toBe(asked);
        leave();
      },
    ),
  );
});

it("says so when it takes too long, and asks no more", async () => {
  await fc.assert(
    fc.asyncProperty(session, async (session) => {
      const { server, shown, leave } = comeBack(session);
      await vi.advanceTimersByTimeAsync(patience);
      expect(shown()).toEqual(Arrival.Late());
      const { asked } = server;
      expect(asked).toBeGreaterThan(patience / often - 2);
      await vi.advanceTimersByTimeAsync(patience);
      expect(server.asked).toBe(asked);
      leave();
    }),
  );
});
