import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { folderAtom } from "../../lib/atoms";
import { DeliveryPanel } from "./DeliveryPanel";
import { FolderPanel } from "./FolderPanel";
import { MakeFolder } from "./MakeFolder";

/**
 * The files of a sortie: in the folder that its people share, if someone made
 * one, or else sent for a week.
 */
export function FilesPanel(sortie: { sortieId: number; token: string }) {
  const { token } = sortie;
  const weekly = <DeliveryPanel {...sortie} />;
  return AsyncResult.match(useAtomValue(folderAtom(token)), {
    onInitial: () => null,
    onFailure: () => weekly,
    onSuccess: ({ value: { project, isMine, canMake, isConnected } }) =>
      project !== null ? (
        <FolderPanel
          isMine={isMine}
          project={project}
          token={token}
          weekly={weekly}
        >
          <DeliveryPanel {...sortie} isOver />
        </FolderPanel>
      ) : canMake ? (
        <DeliveryPanel {...sortie}>
          <MakeFolder isConnected={isConnected} token={token} />
        </DeliveryPanel>
      ) : (
        weekly
      ),
  });
}
