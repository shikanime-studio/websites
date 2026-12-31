import { makeRenewed } from "@shikanime-studio/foundation/boites/renewed";
import { Effect } from "effect";
import { call } from "../../rpc/client";

/**
 * What lets this page reach the files of a project, for whoever is in it. Null
 * for who may not. The client takes a defect for a lack of network.
 */
export const tokenOfProject = (
  project: string,
): Effect.Effect<string | null> => {
  const access = makeRenewed(call((fade) => fade("openFiles", { project })));
  const none = () => Effect.succeed(null);
  return access.current.pipe(
    Effect.map(({ token }) => token),
    Effect.catchTags({
      ProjectNotFound: none,
      FilesNotAllowed: none,
      NoRoomForFiles: none,
      NotSignedIn: none,
    }),
    Effect.orDie,
  );
};
