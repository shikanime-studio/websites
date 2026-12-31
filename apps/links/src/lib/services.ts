import * as Handles from "@shikanime-studio/accounts-sdk/handles";
import * as Invitations from "@shikanime-studio/sorties-sdk/invitation";
import { Layer } from "effect";
import { SORTIES_SITE } from "./config";
import { accountsClient } from "./secrets";

/** What this app asks the others: whose a handle is, and what a sortie is. */
export const services = Layer.merge(
  Handles.layer(accountsClient),
  Invitations.layer({ site: SORTIES_SITE }),
);
