import type { makeDatabase as real } from "../lib/database";
import { Effect } from "effect";

/** A database for tests that has none. */

/** All that was ever put in one, to look for what should not be there. */
export const everKept: Array<unknown> = [];

export const makeDatabase = (() => {
  const all = new Map<string, Map<IDBValidKey, unknown>>();
  const storeOf = (name: string) => {
    const store = all.get(name) ?? new Map<IDBValidKey, unknown>();
    all.set(name, store);
    return store;
  };
  const put = (name: string, value: unknown, key: IDBValidKey) => {
    everKept.push(value);
    storeOf(name).set(key, value);
  };
  return {
    ask: (name: string, _: IDBTransactionMode, request: Asking) =>
      Effect.sync(() =>
        request({
          get: (key) => storeOf(name).get(key),
          put: (value, key) => put(name, value, key),
          delete: (key) => storeOf(name).delete(key),
        }),
      ),
    change: (name: string, key: string, change: Changing) =>
      Effect.sync(() => {
        const after = change(storeOf(name).get(key));
        if (after !== undefined) put(name, after, key);
        return after;
      }),
    drop: (name: string, key: string, isIt: (kept: unknown) => boolean) =>
      Effect.sync(
        () => isIt(storeOf(name).get(key)) && storeOf(name).delete(key),
      ),
  };
}) as unknown as typeof real;

type Asking = (store: {
  readonly get: (key: IDBValidKey) => unknown;
  readonly put: (value: unknown, key: IDBValidKey) => void;
  readonly delete: (key: IDBValidKey) => boolean;
}) => unknown;
type Changing = (before: unknown) => unknown;
