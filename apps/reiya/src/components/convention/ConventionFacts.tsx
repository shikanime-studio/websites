import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import { StudioFact, StudioFacts } from "@shikanime-studio/design";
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
    <div className="w-full max-w-2xl">
      <StudioFacts>
        <StudioFact label={t("convention.when")}>
          {days ? daysText(days, language) : t("convention.daysTbd")}
        </StudioFact>
        <StudioFact label={t("convention.where")}>
          {place ?? t("artist.online")}
        </StudioFact>
        {website ? (
          <StudioFact label={t("convention.website")}>
            <a
              className="underline"
              href={website}
              rel="noopener noreferrer"
              target="_blank"
            >
              {new URL(website).hostname}
            </a>
          </StudioFact>
        ) : null}
      </StudioFacts>
    </div>
  );
}
