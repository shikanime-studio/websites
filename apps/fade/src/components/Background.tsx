import { useAtomMount } from "@effect/atom-react";
import { assistantLinkAtom } from "../lib/assistant-atoms";
import { syncAtom } from "../lib/drive-atoms";
import { editSessionAtom } from "../lib/edit-session";
import { makeCoverAtom, rememberProjectAtom } from "../lib/project-atoms";
import { AssistantExport } from "./AssistantExport";

/**
 * What goes on whichever page is open: the edits of the photo, its project, the drive, and
 * an assistant with what it asks.
 */
export function Background() {
  useAtomMount(assistantLinkAtom);
  useAtomMount(editSessionAtom);
  useAtomMount(syncAtom);
  useAtomMount(rememberProjectAtom);
  useAtomMount(makeCoverAtom);
  return <AssistantExport />;
}
