import type { Release } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { useAtomValue } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { releasesAtom } from "../../lib/atoms";
import { formatTimestamp } from "../../lib/format";

function ReleaseRow({ release }: { release: Release }) {
  const t = useWords();
  const lang = useLocale();
  const onlineOnly = useOnlineOnly();
  const { expiresAt, name, number, photos, sender, url } = release;
  return (
    <li className="border-border flex flex-wrap items-center justify-between gap-3 border-b py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm wrap-anywhere">
          {t("files.release", {
            count: photos,
            name: name ?? t("files.releaseNumber", { number }),
          })}
        </span>
        <span className="text-secondary text-xs">
          {t("files.until", {
            name: sender,
            date: formatTimestamp(expiresAt, lang),
          })}
        </span>
      </div>
      <Button
        href={url}
        label={t("files.open")}
        rel="noopener noreferrer"
        size="sm"
        target="_blank"
        {...onlineOnly}
        variant="secondary"
      />
    </li>
  );
}

/** Finished photos that were sent from the project in Fade, the latest first. */
export function Releases({ token }: { token: string }) {
  const t = useWords();
  const found = useAtomValue(releasesAtom(token));
  return (
    <>
      {isFailure(found) ? (
        <li className="text-secondary py-3 text-xs">
          {t("files.releasesAway")}
        </li>
      ) : null}
      {getOrElse(found, () => []).map((release) => (
        <ReleaseRow key={release.id} release={release} />
      ))}
    </>
  );
}
