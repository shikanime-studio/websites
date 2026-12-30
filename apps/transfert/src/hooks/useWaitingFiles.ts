import type { SendFilesType } from "../lib/waiting/send-files";
import { useWaiting } from "@shikanime-studio/foundation/outbox-atoms";
import { outbox } from "../lib/waiting/outbox";

/** What is not sent yet, also when the server refused it. */
export const useWaitingFiles = (): readonly SendFilesType[] =>
  useWaiting(outbox).map(({ change }) => change);
