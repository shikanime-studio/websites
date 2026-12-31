import type { MeasuringProject } from "./useMeasuringQuestion";
import { Button } from "@astryxdesign/core/Button";
import { useId } from "react";
import { StudioLeavingLink } from "../components/navigation/StudioLeavingLink";
import { useLanguage } from "../i18n/current";
import { useStudioWords } from "../i18n/words";
import { legalAddress } from "../legal/legal";
import { chooseMeasuring } from "./current-measuring";
import { useMeasuringQuestion } from "./useMeasuringQuestion";

/**
 * Asks once whether visits may be recorded, and records them after a yes only.
 * An app without a `token` records nothing, and has nothing to ask.
 */
export function StudioMeasuringPrompt(project: MeasuringProject) {
  const words = useStudioWords();
  const language = useLanguage();
  const id = useId();
  if (!useMeasuringQuestion(project)) return null;
  return (
    <section
      aria-labelledby={id}
      className="studio-measuring studio-measuring--app"
    >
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
        <Button
          label={words.measuringNo}
          onClick={() => {
            chooseMeasuring("no");
          }}
          variant="secondary"
        />
        <Button
          label={words.measuringYes}
          onClick={() => {
            chooseMeasuring("yes");
          }}
          variant="secondary"
        />
      </div>
    </section>
  );
}
