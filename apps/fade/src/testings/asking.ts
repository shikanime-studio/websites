import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
} from "@shikanime-studio/sdk/session";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Layer } from "effect";
import { accounts } from "../schema";

/** What someone allowed Fade to do in another app, as Accounts has it. */
type Token = "given" | "never" | "taken back" | "unanswered";

export interface Who {
  readonly token?: Token;
  readonly isIn?: boolean;
}

const user = { id: "me", name: "Me", email: "me@example.com", image: null };

/** Who asks Fade's server, with the token "a token" once they allowed it. */
export const asking = ({ token = "given", isIn = true }: Who) => {
  const getAccessToken = async () => {
    if (token === "unanswered") throw new Error("No answer");
    if (token === "taken back")
      throw Object.assign(new Error("Gone"), { statusCode: 400 });
    return Promise.resolve({ accessToken: "a token" });
  };
  const rows = token === "never" ? [] : [["row", "person"]];
  return {
    identity: Layer.succeed(SignedIn, (call) =>
      isIn
        ? Effect.provideService(call, CurrentUser, user)
        : Effect.fail(new NotSignedIn()),
    ),
    auth: () => ({ api: { getAccessToken } }),
    db: () => drizzle(() => Promise.resolve({ rows })),
    accounts,
  };
};
