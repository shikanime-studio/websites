import * as Copies from "@shikanime-studio/sdk/copies";
import { Effect, Schema } from "effect";
import { family, make, withReactivity } from "effect/reactivity/Atom";
import { AskedFor, Mine } from "../../rpc/requests";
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

/** What someone is asked for, or null when it takes no more files. */
export const askedForAtom = family((id: string) =>
  make(
    Copies.deviceFirst({
      copy: Copies.device.of(["fileRequest", id], Schema.NullOr(AskedFor)),
      ask: requestsClient
        .look(id)
        .pipe(Effect.catchTag("RequestGone", () => Effect.succeed(null))),
      away: ({ _tag }) => _tag === "NoAnswer",
    }),
  ),
);
