import type { Duration } from "effect";
import { askApp } from "@shikanime-studio/sdk/ask";
import { SignedIn } from "@shikanime-studio/sdk/session";
import { Effect, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { Rpc, RpcGroup } from "effect/rpc";
import { NewHandleSchema } from "./handle";
import { usualChoosing } from "./usual";

/**
 * Choosing one's own handle from the page of any app. The cookies of Accounts
 * say who asks, as for the news.
 */

/** Where Accounts answers the call below. */
export const ownHandlePath = "/rpc/own-handle";

/** Someone else has it. */
export class HandleTaken extends Schema.TaggedError<HandleTaken>()(
  "HandleTaken",
  {},
) {}

/** Accounts knows someone else in this browser than the app does. */
export class SomeoneElse extends Schema.TaggedError<SomeoneElse>()(
  "SomeoneElse",
  {
    /** Who is signed in to Accounts. */
    email: Schema.String,
  },
) {}

export class OwnHandleRpcs extends RpcGroup.make(
  Rpc.make("chooseHandle", {
    payload: {
      handle: NewHandleSchema,
      /** Who the app says it is for. */
      email: Schema.String,
    },
    error: Schema.Union([HandleTaken, SomeoneElse]),
  }),
).middleware(SignedIn) {}

/** Asks it from a page, as every app of the studio is on one domain. */
export const chooseHandle = (
  asked: { readonly handle: string; readonly email: string },
  {
    accountsSite,
    within = usualChoosing,
  }: { readonly accountsSite: string; readonly within?: Duration.Input },
) =>
  askApp(
    OwnHandleRpcs,
    { url: `${accountsSite}${ownHandlePath}`, within },
    (accounts) => accounts.chooseHandle(asked),
  ).pipe(
    Effect.provideService(FetchHttpClient.RequestInit, {
      credentials: "include",
    }),
  );
