import { Button } from "@astryxdesign/core/Button";
import { useEffect, useId, useSyncExternalStore } from "react";
import { useLanguage } from "../i18n/current";
import { useStudioWords } from "../i18n/words";
import { legalAddress } from "../legal/legal";
import {
  chooseMeasuring,
  measureVisits,
  useMeasuring,
} from "./current-measuring";

const never = () => () => {};

/**
 * Asks once whether visits may be recorded, and records them after a yes only.
 * An app without a `token` records nothing, and has nothing to ask.
 */
export function StudioMeasuringPrompt({
  token,
  host,
}: {
  token: string | undefined;
  host?: string | undefined;
}) {
  const words = useStudioWords();
  const language = useLanguage();
  const answer = useMeasuring();
  const id = useId();
  // Only the browser knows whether they answered before.
  const isInBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

  useEffect(
    () => (token ? measureVisits({ token, host }) : undefined),
    [token, host],
  );

  if (!token || !isInBrowser || answer !== "unasked") return null;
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
        <a href={legalAddress("privacy", language)}>{words["legal.privacy"]}</a>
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
