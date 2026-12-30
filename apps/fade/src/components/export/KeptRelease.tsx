import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { keptReleaseAtom } from "../../lib/releases/release-export";

/** Which release the last export is, and where to find it. */
export function KeptRelease() {
  const t = useWords();
  const release = useAtomValue(keptReleaseAtom);
  const project = useAtomValue(openedProjectAtom);
  if (!release || release.project !== project?.id) return null;
  return (
    <Text type="supporting">
      {t("release.kept", { number: String(release.number) })}
    </Text>
  );
}
