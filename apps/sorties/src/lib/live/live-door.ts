import { Option, Schema } from "effect";
import { ShareToken } from "../inputs";

/** Where a page and the room of a sortie talk, below the site of the app. */
export const livePath = (token: string): string => `/api/share/${token}/live`;

const LIVE_PATH = /^\/api\/share\/([^/]+)\/live$/;
const readToken = Schema.decodeUnknownOption(ShareToken);

/** Which sortie an address asks for, if it is one of those. */
export const liveTokenOf = (pathname: string): Option.Option<string> =>
  Option.flatMap(
    Option.fromNullishOr(LIVE_PATH.exec(pathname)?.[1]),
    readToken,
  );
