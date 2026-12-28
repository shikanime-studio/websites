import type { ConventionType } from "../../rpc/contract";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { daysText } from "../../lib/conventions";

/** When and where the convention is, and its own site. */
export function ConventionFacts({
  convention,
}: {
  convention: ConventionType;
}) {
  const t = useWords();
  const language = formattingTag[useLanguage()];
  const { days, place, website } = convention;
  return (
    <dl className="studio-readout w-full max-w-2xl">
      <div>
        <dt>{t("convention.when")}</dt>
        <dd>{days ? daysText(days, language) : t("convention.daysTbd")}</dd>
      </div>
      <div>
        <dt>{t("convention.where")}</dt>
        <dd>{place ?? t("artist.online")}</dd>
      </div>
      {website ? (
        <div>
          <dt>{t("convention.website")}</dt>
          <dd>
            <a
              className="underline"
              href={website}
              rel="noopener noreferrer"
              target="_blank"
            >
              {new URL(website).hostname}
            </a>
          </dd>
        </div>
      ) : null}
    </dl>
  );
}
