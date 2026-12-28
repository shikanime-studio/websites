import type { FileEntry } from "@shikanime-studio/vfs";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { Exit } from "effect";
import { Link2 } from "lucide-react";
import { useReported } from "../../hooks/drive/useReported";
import { useWords } from "../../i18n/messages";
import { linkAtom } from "../../lib/drive/drive-atoms";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** Makes one link for all the files. */
export function SendLink({
  files,
  onMade,
}: {
  files: readonly FileEntry[];
  /** Gets the path of the link on this site. */
  onMade: (url: string) => void;
}) {
  const t = useWords();
  const { project } = useDrivePlace();
  const makeLink = useAtomSet(linkAtom, { mode: "promiseExit" });
  const reported = useReported();
  return (
    <Button
      clickAction={async () => {
        const link = makeLink(files.map(({ id }) => id));
        if (!(await reported(link))) return;
        const exit = await link;
        if (Exit.isSuccess(exit)) onMade(exit.value.url);
      }}
      icon={<Link2 className="size-4" />}
      // The files of a project are for its people alone.
      isDisabled={project !== null}
      {...(project !== null && { tooltip: t("projects.noLinks") })}
      label={t("drive.sendLink")}
      variant="primary"
    />
  );
}
