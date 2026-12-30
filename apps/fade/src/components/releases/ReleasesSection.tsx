import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { releasesAtom } from "../../lib/releases/release-atoms";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { ReleaseDialog } from "./ReleaseDialog";
import { ReleaseRow } from "./ReleaseRow";

/** What was exported from the open project, with its edits as they were. */
export function ReleasesSection() {
  const t = useWords();
  const project = useAtomValue(openedProjectAtom);
  return (
    <CollapsibleSection
      title={t("releases")}
      id="sidebarSectionCollapsedReleases"
      icon={toolIcon("releases")}
    >
      {project ? <ReleaseList /> : <Text>{t("releases.noProject")}</Text>}
    </CollapsibleSection>
  );
}

function ReleaseList() {
  const t = useWords();
  const why = useWhy();
  const result = useAtomValue(releasesAtom);
  const [opened, setOpened] = useState<number | null>(null);
  if (AsyncResult.isFailure(result))
    return <Text>{why(result.cause, t("releases.failed"))}</Text>;
  const releases = AsyncResult.getOrElse(result, () => null);
  if (!releases) return null;
  if (releases.length === 0) return <Text>{t("releases.none")}</Text>;
  const shown = releases.find(({ release }) => release.number === opened);
  return (
    <>
      <ol
        aria-label={t("releases")}
        className="m-0 flex list-none flex-col gap-1 p-0"
      >
        {releases.map(({ release, difference, links }) => (
          <ReleaseRow
            key={release.id}
            difference={difference}
            link={links[0]}
            release={release}
            onOpen={() => setOpened(release.number)}
          />
        ))}
      </ol>
      <ReleaseDialog listed={shown} onClose={() => setOpened(null)} />
    </>
  );
}
