import { StudioKicker } from "@shikanime-studio/design";
import { studioApps } from "@shikanime-studio/design/apps";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { AppReadout } from "./AppReadout";
import { AppRow } from "./AppRow";
import { Section } from "./Section";

/** Every app of the studio in a table, and beside it more about the chosen one. */
export function EcosystemSection() {
  const words = useWords();
  const [chosen, setChosen] = useState<string>(studioApps[0].name);
  return (
    <Section id="ecosystem">
      <StudioKicker>{words["apps.kicker"]}</StudioKicker>
      <h2 className="studio-title" id="ecosystem-title">
        {words["apps.title"]}
      </h2>
      <div className="index">
        <table>
          <thead>
            <tr className="studio-label">
              <th scope="col">{words["apps.app"]}</th>
              <th className="index__kind" scope="col">
                {words["apps.for"]}
              </th>
              <th scope="col">
                <span className="sr-only">{words["apps.address"]}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {studioApps.map((app) => (
              <AppRow
                app={app}
                isChosen={app.name === chosen}
                key={app.name}
                onChoose={() => setChosen(app.name)}
              />
            ))}
          </tbody>
        </table>
        <div aria-live="polite" className="index__readouts">
          {studioApps.map((app) => (
            <AppReadout
              app={app}
              isChosen={app.name === chosen}
              key={app.name}
            />
          ))}
        </div>
      </div>
    </Section>
  );
}
