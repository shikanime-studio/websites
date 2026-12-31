import { studioSession } from "@shikanime-studio/foundation/auth/client";
import { createAuthClient } from "better-auth/client";
import { Effect } from "effect";
import { SITE } from "./config";
import { eraseHandovers } from "./handover/handovers";
import { changesWithFiles } from "./waiting/kept-files";

export const authClient = createAuthClient({ baseURL: SITE });

export const session = studioSession(authClient, {
  changesOf: (owner) => {
    const { count, forget } = changesWithFiles(owner);
    return { count, forget: Effect.andThen(eraseHandovers, forget) };
  },
});
