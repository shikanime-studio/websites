import type { ShownFile } from "../../lib/drive/drive-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Exit } from "effect";
import { Link2 } from "lucide-react";
import { useReported } from "../../hooks/drive/useReported";
import { useWords } from "../../i18n/messages";
import { isOnlyHere } from "../../lib/drive/addresses";
import { linkAtom } from "../../lib/drive/drive-atoms";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** Makes one link for all the files. */
export function SendLink({
  files,
  onMade,
}: {
  files: readonly ShownFile[];
  /** Gets the path of the link on this site. */
  onMade: (url: string) => void;
}) {
  const t = useWords();
  const { project } = useDrivePlace();
  const makeLink = useAtomSet(linkAtom, { mode: "promiseExit" });
  const reported = useReported();
  const online = useOnlineOnly();
  // The files of a project are for its people alone.
  const refusal =
    project !== null
      ? t("projects.noLinks")
      : files.some(isOnlyHere)
        ? t("drive.linkLater")
        : null;
  return (
    <Button
      clickAction={async () => {
        const link = makeLink(files.map(({ id, there = id }) => there));
        if (!(await reported(link))) return;
        const exit = await link;
        if (Exit.isSuccess(exit)) onMade(exit.value.url);
      }}
      icon={<Link2 className="size-4" />}
      {...(refusal === null ? online : { isDisabled: true, tooltip: refusal })}
      label={t("drive.sendLink")}
      variant="primary"
    />
  );
}
