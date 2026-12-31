import type { Language } from "../i18n/languages";
import type { MeasuringProject } from "./useMeasuringQuestion";
import { useId } from "react";
import { StudioLeavingLink } from "../components/navigation/StudioLeavingLink";
import { useStudioWords } from "../i18n/words";
import { legalAddress } from "../legal/legal";
import { chooseMeasuring } from "./current-measuring";
import { useMeasuringQuestion } from "./useMeasuringQuestion";

/** `StudioMeasuringPrompt`, for an app without the buttons of Astryx. */
export function StudioMeasuringNote({
  language,
  ...project
}: MeasuringProject & { language: Language }) {
  const words = useStudioWords();
  const id = useId();
  if (!useMeasuringQuestion(project)) return null;
  return (
    <section aria-labelledby={id} className="studio-measuring">
      <h2 className="studio-measuring__title" id={id}>
        {words.measuringAsk}
      </h2>
      <p>
        {words.measuringWhat}{" "}
        <StudioLeavingLink href={legalAddress("privacy", language)}>
          {words["legal.privacy"]}
        </StudioLeavingLink>
      </p>
      <div className="studio-measuring__answers">
        <button
          className="studio-key"
          onClick={() => chooseMeasuring("no")}
          type="button"
        >
          {words.measuringNo}
        </button>
        <button
          className="studio-key"
          onClick={() => chooseMeasuring("yes")}
          type="button"
        >
          {words.measuringYes}
        </button>
      </div>
    </section>
  );
}
