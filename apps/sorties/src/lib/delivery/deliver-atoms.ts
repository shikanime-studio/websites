import type { Progress } from "./send";
import { Effect, Stream } from "effect";
import { family } from "effect/reactivity/Atom";
import { mutation } from "effect/reactivity/Reactivity";
import { Client } from "../../rpc/client";
import { PAGE_POLICY } from "../config";
import { sendFiles } from "./send";

/** Begins a delivery, sends each file, and says that they are all there. */
const deliver = (token: string, files: readonly File[]) => {
  const deliveries = { deliveries: [token] };
  const first: Progress = { done: 1, total: files.length };
  const sent = Effect.gen(function* () {
    const client = yield* Client;
    const { id } = yield* client("startDelivery", {
      token,
      files: files.map(({ name, size }) => ({ name, size })),
    }).pipe(mutation([deliveries]));
    const finish = client("finishDelivery", { id }).pipe(
      mutation([deliveries, "sorties"]),
    );
    return Stream.concat(
      sendFiles({ ...PAGE_POLICY, delivery: id }, files),
      Stream.drain(Stream.fromEffect(finish)),
    );
  });
  return Stream.concat(Stream.succeed(first), Stream.unwrap(sent));
};

/** Sends the files that it is set to, and holds which one is on its way. */
export const deliverAtom = family((token: string) =>
  Client.runtime.fn((files: readonly File[]) => deliver(token, files)),
);
