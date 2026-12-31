import type { NewRequest } from "@shikanime-studio/transfert-sdk/requests";
import type { FnContext } from "effect/reactivity/Atom";
import * as Copies from "@shikanime-studio/sdk/copies";
import { AskedFor, Mine } from "@shikanime-studio/transfert-sdk/requests";
import { Effect, Schema } from "effect";
import {
  family,
  fn,
  make,
  withReactivity,
  withServerValueInitial,
} from "effect/reactivity/Atom";
import { requestsClient } from "./requests-client";

/** What has to be read again after a request is made or closed. */
const requestsKey = "fileRequests";

/** The requests of who is signed in, and what came by them. */
export const requestsAtom = make(
  Copies.deviceFirst({
    copy: Copies.device.of([requestsKey], Mine),
    ask: requestsClient.mine,
    away: ({ _tag }) => _tag === "NoAnswer",
  }),
).pipe(withReactivity([requestsKey]));

/** Makes a link where others send files. Each form has one of its own. */
export const askForFilesAtom = () =>
  fn(
    (
      { title, message, days }: (typeof NewRequest)["Type"],
      context: FnContext,
    ) =>
      requestsClient
        .make({ title: title.trim(), message: message.trim(), days })
        .pipe(
          Effect.tap(() => Effect.sync(() => context.refresh(requestsAtom))),
        ),
  );

/**
 * What someone is asked for, or null when it takes no more files.
 *
 * The server can't ask, so what it draws waits for an answer, as the page does
 * when it starts.
 */
export const askedForAtom = family((id: string) =>
  make(
    Copies.deviceFirst({
      copy: Copies.device.of(["fileRequest", id], Schema.NullOr(AskedFor)),
      ask: requestsClient
        .look(id)
        .pipe(Effect.catchTag("RequestGone", () => Effect.succeed(null))),
      away: ({ _tag }) => _tag === "NoAnswer",
    }),
  ).pipe(withServerValueInitial),
);
