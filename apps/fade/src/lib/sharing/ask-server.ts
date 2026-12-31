import type { Effect as EffectOf } from "effect";
import { Unavailable } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import { RpcClientError } from "effect/rpc/RpcClientError";
import { call } from "../../rpc/client";
import { projectDrive } from "../drive/drives";

/** What Fade asks its server of a project, outside of the pages. */

const away = (cause: unknown) => new Unavailable({ message: String(cause) });

/** Without a network the client has a failure of its own, or a defect. */
export const heard = <A, E, R>(
  asked: EffectOf.Effect<A, E | RpcClientError, R>,
) =>
  asked.pipe(
    Effect.catchDefect((defect) => Effect.fail(away(defect))),
    Effect.mapError((error) =>
      error instanceof RpcClientError ? away(error) : error,
    ),
  );

export const askProject = (project: string) =>
  heard(call((fade) => fade("getProject", { project })));

export const makeOnline = (project: {
  readonly id: string;
  readonly name: string;
}) => heard(call((fade) => fade("makeProject", project)));

/** Of someone else it is only theirs to name. */
export const renameOnline = (project: string, name: string) =>
  heard(call((fade) => fade("renameProject", { project, name }))).pipe(
    Effect.catchTag("ProjectNotFound", () => Effect.void),
  );

/**
 * Deletes a project for everyone when it is of this person, and has them leave
 * it when it is not. Its files go in the bin of Boites. Who is signed out, or
 * not in it any more, has nothing to end there.
 */
export const endOnline = (project: string) =>
  Effect.gen(function* () {
    const { role } = yield* askProject(project);
    if (role !== "owner") {
      yield* heard(call((fade) => fade("leaveProject", { project })));
      return;
    }
    // Afterwards nobody is let in to see what there is.
    const vfs = yield* projectDrive(project).files;
    const files = yield* Effect.orElseSucceed(vfs.list(vfs.root), () => []);
    yield* heard(call((fade) => fade("deleteProject", { project })));
    yield* Effect.forEach(
      files,
      ({ id }) => Effect.ignore(vfs.remove(id), { log: true }),
      { concurrency: 4, discard: true },
    );
  }).pipe(
    Effect.catchTags({
      ProjectNotFound: () => Effect.void,
      PersonNotFound: () => Effect.void,
      NotSignedIn: () => Effect.void,
    }),
  );
