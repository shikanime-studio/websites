import { studioSession } from "@shikanime-studio/foundation/auth/client";
import { createAuthClient } from "better-auth/client";
import { Effect } from "effect";
import { SITE } from "./config";
import { copiesWithDrives, driveChangesOf } from "./drive/drive-storage";
import { eraseHandovers } from "./handover/handovers";
import { changesWithFiles } from "./waiting/kept-files";

export const authClient = createAuthClient({ baseURL: SITE });

export const session = studioSession(authClient, {
  copies: copiesWithDrives,
  changesOf: (owner) => {
    const [files, drives] = [changesWithFiles(owner), driveChangesOf(owner)];
    return {
      count: Effect.zipWith(files.count, drives.count, (a, b) => a + b),
      forget: Effect.andThen(
        eraseHandovers,
        Effect.andThen(files.forget, drives.forget),
      ),
    };
  },
});
