import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { AskField } from "./AskField";
import { WithModel } from "./WithModel";

/** Where to say what to do with the photo, and what came of that. */
export function Asking() {
  return (
    <WithModel search={useWorkspaceSearch()} sent="ask.aboutKey">
      {(answering) => <AskField {...answering} />}
    </WithModel>
  );
}
