import { linkAssistant } from "@shikanime-studio/foundation/assistant";
import { Client } from "../../rpc/client";
import { ACCOUNTS_SITE } from "../config";
import { answerAssistant } from "./assistant";

/** Lets an assistant use Sorties, if the user does. */
export const assistantLinkAtom = Client.runtime.atom((get) =>
  linkAssistant(get, {
    accountsSite: ACCOUNTS_SITE,
    answer: (request, canEdit, registry) =>
      answerAssistant(registry)(request, canEdit),
  }),
);
