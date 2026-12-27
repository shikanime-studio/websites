import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { identity } from "./auth";
import { session } from "./auth-client";

/** For loaders. On the server only the request itself says who is asking. */
export const isSignedIn = createIsomorphicFn()
  .server(async () => (await identity.userOf(getRequest().headers)) !== null)
  .client(session.isSignedIn);
