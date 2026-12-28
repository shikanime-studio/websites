import type { AppName } from "@shikanime-studio/design/ports";
import { measuringCookieName } from "@shikanime-studio/design/measuring/answer";
import { developmentSite } from "@shikanime-studio/design/ports";

/** A browser where someone said that their visits may not be recorded. */
export function answeredNo(app: AppName) {
  const { hostname } = new URL(developmentSite(app));
  return {
    cookies: [
      {
        name: measuringCookieName,
        value: "no",
        domain: hostname,
        path: "/",
        expires: -1,
        httpOnly: false,
        secure: false,
        sameSite: "Lax" as const,
      },
    ],
    origins: [],
  };
}
