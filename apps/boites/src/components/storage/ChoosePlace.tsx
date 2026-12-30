import type { StorageKind } from "@shikanime-studio/boites-sdk/boxes";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useReported } from "../../hooks/useReported";
import { useWords } from "../../i18n/messages";
import { choosePlaceAtom } from "../../lib/storage/places-atoms";

/** Sends new files to the other storage that someone has. */
export function ChoosePlace({ storage }: { storage: StorageKind }) {
  const t = useWords();
  const online = useOnlineOnly();
  const reported = useReported();
  const choose = useAtomSet(choosePlaceAtom, { mode: "promiseExit" });
  return (
    <Button
      clickAction={async () => {
        await reported(choose(storage));
      }}
      label={t(
        storage === "google" ? "storage.useGoogle" : "storage.useStudio",
      )}
      variant="secondary"
      {...online}
    />
  );
}
