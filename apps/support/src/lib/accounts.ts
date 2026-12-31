import * as Newsroom from "@shikanime-studio/accounts-sdk/newsroom";
import * as Roles from "@shikanime-studio/accounts-sdk/roles";
import { Layer } from "effect";
import { accountsClient } from "./secrets";

/** What this app asks Accounts in its own name. */
export const accountsLayer = Layer.merge(
  Newsroom.layer(accountsClient),
  Roles.layer(accountsClient),
);
