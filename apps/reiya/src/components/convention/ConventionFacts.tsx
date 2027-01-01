import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import {
  StudioFact,
  StudioFacts,
  StudioLeavingLink,
} from "@shikanime-studio/design";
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
            <StudioLeavingLink
              className="inline-flex items-center underline pointer-coarse:min-h-10"
              href={website}
              target="_blank"
            >
              {new URL(website).hostname}
            </StudioLeavingLink>
          </StudioFact>
        ) : null}
      </StudioFacts>
    </div>
  );
}
