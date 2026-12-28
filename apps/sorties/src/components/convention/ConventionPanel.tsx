import type { ConventionType } from "../../lib/convention/convention";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { conventionAtom } from "../../lib/atoms";
import { REIYA_SITE } from "../../lib/config";
import { formatDays } from "../../lib/format";
import { Panel } from "../pages/Panel";

const FEW_BOOTHS = 5;
const FEW_PIECES = 6;

/** What Reiya knows today of the convention that a sortie goes to. */
export function ConventionPanel({ slug }: { slug: string }) {
  const t = useWords();
  const atom = conventionAtom(slug);
  const result = useAtomValue(atom);
  const retry = useAtomRefresh(atom);

  return (
    <Panel label={t("convention.title")}>
      {isSuccess(result) ? (
        result.value === null ? (
          <p className="text-secondary text-sm">{t("convention.unknown")}</p>
        ) : (
          <Known convention={result.value} />
        )
      ) : isFailure(result) ? (
        <>
          <p className="text-secondary text-sm">
            {t("convention.unavailable")}
          </p>
          <div>
            <Button
              label={t("home.retry")}
              onClick={retry}
              size="sm"
              variant="secondary"
            />
          </div>
        </>
      ) : (
        <StudioLoading size="sm" />
      )}
    </Panel>
  );
}

function Known({ convention }: { convention: ConventionType }) {
  const t = useWords();
  const lang = useLocale();
  const { slug, name, days, booths, merch } = convention;
  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{name}</p>
        <p className="text-secondary text-sm">
          {days ? formatDays(days, lang) : t("convention.daysTbd")}
        </p>
      </div>
      {booths.length > 0 ? (
        <dl className="studio-readout">
          {booths.slice(0, FEW_BOOTHS).map((booth) => (
            <div key={booth.id}>
              <dt className="truncate">{booth.name}</dt>
              <dd>{t("convention.items", { count: booth.itemCount })}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-secondary text-sm">{t("convention.noBooths")}</p>
      )}
      {merch.length > 0 ? (
        <ul
          aria-label={t("convention.merch")}
          className="grid grid-cols-3 gap-2"
        >
          {merch.slice(0, FEW_PIECES).map((piece) => (
            <li className="min-w-0" key={piece.id}>
              {piece.images[0] ? (
                <img
                  alt=""
                  className="bg-surface aspect-square w-full object-cover"
                  loading="lazy"
                  src={piece.images[0].src}
                />
              ) : (
                <div className="bg-surface aspect-square w-full" />
              )}
              <p className="truncate pt-1 text-xs">{piece.title}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <div>
        <Button
          href={`${REIYA_SITE}/events/${slug}`}
          label={t("convention.open")}
          size="sm"
          variant="secondary"
        />
      </div>
    </>
  );
}
