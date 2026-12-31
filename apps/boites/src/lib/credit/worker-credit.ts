import { layer } from "@shikanime-studio/accounts-sdk/credit";
import { accountsClient } from "../secrets";

/** The credit of people, as Accounts keeps it. */
export const workerCredit = layer(accountsClient);
