import { layer } from "@shikanime-studio/accounts-sdk/credit";
import { accountsClient } from "../secrets";

export const workerCredit = layer(accountsClient);
