import type { ProjectRelease } from "@shikanime-studio/fade-sdk/releases";
import { Text } from "@astryxdesign/core/Text";
import { transferUrl } from "@shikanime-studio/transfert-sdk/transfer";
import { useReleaseWords } from "../../hooks/releases/useReleaseWords";
import { useWords } from "../../i18n/messages";
import { TRANSFERT_SITE } from "../../lib/config";
import { ReleaseLinks } from "../releases/ReleaseLinks";

/** Photos of a project that were sent, for as long as their links work. */
export function SharedReleases({
  releases,
}: {
  releases: readonly ProjectRelease[];
}) {
  const t = useWords();
  const words = useReleaseWords();
  if (releases.length === 0) {
    return (
      <Text size="sm" color="secondary">
        {t("sharing.noReleases")}
      </Text>
    );
  }
  return (
    <ol
      aria-label={t("sharing.releases")}
      className="m-0 flex list-none flex-col gap-4 p-0"
    >
      {releases.map((release) => (
        <li key={release.id} className="flex flex-col gap-1">
          <Text>{words.title(release)}</Text>
          <Text size="sm" color="secondary">
            {t("sharing.releaseOf", {
              count: release.photos,
              name: release.sender.name,
            })}
          </Text>
          <ReleaseLinks
            links={[
              { ...release, url: transferUrl(TRANSFERT_SITE, release.id) },
            ]}
          />
        </li>
      ))}
    </ol>
  );
}
