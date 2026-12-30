import type { studioApps } from "@shikanime-studio/design/apps";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";

/** What an app does, and for whom. All are written, and the chosen one shows. */
export function AppReadout({
  app: { name, href },
  isChosen,
}: {
  app: (typeof studioApps)[number];
  isChosen: boolean;
}) {
  const words = useWords();
  const shared = useStudioWords();
  return (
    <div className="index__readout" hidden={!isChosen}>
      <p className="studio-label">{shared[`purpose.${name}`]}</p>
      <h3>{name}</h3>
      <p className="index__text">{words[`${name}.description`]}</p>
      <dl className="studio-readout">
        <div>
          <dt>{words["apps.madeFor"]}</dt>
          <dd>{words[`${name}.audience`]}</dd>
        </div>
        <div>
          <dt>{words["apps.address"]}</dt>
          <dd>{new URL(href).hostname}</dd>
        </div>
      </dl>
    </div>
  );
}
