import { useAtomMount } from "@effect/atom-react";
import { assistantLinkAtom } from "../lib/assistant/assistant-atoms";
import { sendWaitingAtom, syncAtom } from "../lib/drive/drive-atoms";
import { editSessionAtom } from "../lib/edits/edit-session";
import { editTogetherAtom } from "../lib/edits/together-atoms";
import {
  makeCoverAtom,
  rememberProjectAtom,
} from "../lib/projects/project-atoms";
import { AssistantExport } from "./assistant/AssistantExport";

/**
 * What goes on whichever page is open: the edits of the photo, its project, the drive, and
 * an assistant with what it asks.
 */
export function Background() {
  useAtomMount(assistantLinkAtom);
  useAtomMount(editSessionAtom);
  useAtomMount(editTogetherAtom);
  useAtomMount(syncAtom);
  useAtomMount(sendWaitingAtom);
  useAtomMount(rememberProjectAtom);
  useAtomMount(makeCoverAtom);
  return <AssistantExport />;
}
