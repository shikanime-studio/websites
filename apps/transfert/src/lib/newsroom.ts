import * as Newsroom from "@shikanime-studio/accounts-sdk/newsroom";
import { accountsClient } from "./secrets";

/** Tells people by their handle. It keeps its token as long as this runs. */
export const newsroom = Newsroom.layer(accountsClient);
