import type {
  Answer,
  NewRequest,
} from "@shikanime-studio/transfert-sdk/requests";
import type { RpcGroup } from "effect/rpc";
import { NoAnswer } from "@shikanime-studio/foundation/sending/failures";
import { askApp } from "@shikanime-studio/sdk/ask";
import {
  RequestRpcs,
  requestsPath,
} from "@shikanime-studio/transfert-sdk/requests";
import { Effect } from "effect";
import { PAGE_POLICY } from "../config";

type Calls = RpcGroup.Rpcs<typeof RequestRpcs>;

const ask = <A, E>(use: Parameters<typeof askApp<Calls, A, E>>[2]) =>
  askApp(
    RequestRpcs,
    { url: requestsPath, within: PAGE_POLICY.answersWithin },
    use,
  );

const silence = {
  AppAway: (cause: unknown) => new NoAnswer({ cause }),
  RpcClientError: (cause: unknown) => new NoAnswer({ cause }),
};

/** What the pages ask of the server about requests for files. */
export const requestsClient = {
  make: (asked: (typeof NewRequest)["Type"]) =>
    ask((server) => server.make(asked)).pipe(Effect.catchTags(silence)),
  mine: ask((server) => server.mine()).pipe(Effect.catchTags(silence)),
  close: (id: string) =>
    ask((server) => server.close({ id })).pipe(Effect.catchTags(silence)),
  look: (id: string) =>
    ask((server) => server.look({ id })).pipe(Effect.catchTags(silence)),
  answer: (answer: (typeof Answer)["Type"]) =>
    ask((server) => server.answer(answer)).pipe(Effect.catchTags(silence)),
  finish: (link: { readonly id: string; readonly uploadKey: string }) =>
    ask((server) => server.finish(link)).pipe(Effect.catchTags(silence)),
};
