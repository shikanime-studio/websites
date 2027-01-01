import { useAtomInitialValues, useAtomMount } from "@effect/atom-react";
import { ownAssistantTools } from "../../lib/assistant/assistant";
import { assistantLinkAtom } from "../../lib/assistant/assistant-link";
import { ownAssistantToolsAtom } from "../../lib/assistant/assistant-tools";
import { syncBoxAtom } from "../../lib/box/box-atoms";
import { sendWaitingAtom } from "../../lib/drive/drive-atoms";
import { editSessionAtom } from "../../lib/edits/edit-session";
import { keepBesideAtom } from "../../lib/edits/sidecar-atoms";
import { editTogetherAtom } from "../../lib/edits/together-atoms";
import { keepModulesAtom } from "../../lib/kept/kept-atoms";
import { keepOldReleasesAtom } from "../../lib/projects/old-releases-atoms";
import {
  makeCoverAtom,
  makeMadeCoverAtom,
  rememberProjectAtom,
} from "../../lib/projects/project-atoms";
import { resumeWritingAtom } from "../../lib/ratings/writing-atoms";
import { editLikeLastAtom } from "../../lib/watch/like-last-atoms";
import { AskMemory } from "../ask/AskMemory";
import { AssistantExport } from "../assistant/AssistantExport";
import { BoxStopped } from "../attention/BoxStopped";
import { CameraStopped } from "../attention/CameraStopped";
import { DriveStopped } from "../attention/DriveStopped";
import { LeftOutEffects } from "../attention/LeftOutEffects";
import { NotInFiles } from "../attention/NotInFiles";
import { WatchStopped } from "../attention/WatchStopped";
import { DeviceDoor } from "../devices/DeviceDoor";

/**
 * What goes on whichever page is open: the edits of the photo, its project, the
 * drive, the modules, an assistant with what it asks, and the other devices of the person. It tells
 * the warning sign as well.
 */
export function Background() {
  useAtomInitialValues([[ownAssistantToolsAtom, ownAssistantTools]]);
  useAtomMount(assistantLinkAtom);
  useAtomMount(editSessionAtom);
  useAtomMount(editTogetherAtom);
  useAtomMount(editLikeLastAtom);
  useAtomMount(keepBesideAtom);
  useAtomMount(syncBoxAtom);
  useAtomMount(sendWaitingAtom);
  useAtomMount(keepModulesAtom);
  useAtomMount(rememberProjectAtom);
  useAtomMount(keepOldReleasesAtom);
  useAtomMount(makeCoverAtom);
  useAtomMount(makeMadeCoverAtom);
  useAtomMount(resumeWritingAtom);
  return (
    <>
      <AskMemory />
      <AssistantExport />
      <BoxStopped />
      <CameraStopped />
      <DriveStopped />
      <LeftOutEffects />
      <NotInFiles />
      <WatchStopped />
      <DeviceDoor />
    </>
  );
}
