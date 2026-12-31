import type { studioApps } from "@shikanime-studio/design/apps";
import { StudioLeaving } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";

/** An app in the table. Choosing it, anywhere on its row, tells more of it. */
export function AppRow({
  app: { name, href },
  isChosen,
  onChoose,
}: {
  app: (typeof studioApps)[number];
  isChosen: boolean;
  onChoose: () => void;
}) {
  const words = useWords();
  const purpose = useStudioWords()[`purpose.${name}`];
  return (
    // The button in it does the same from the keyboard.
    <tr onClick={onChoose}>
      <td>
        <button aria-pressed={isChosen} className="index__name" type="button">
          {name}
        </button>
        <span className="index__brief">
          <span className="index__label">{name}</span>
          {purpose}
        </span>
      </td>
      <td className="index__meta index__kind">{purpose}</td>
      <td className="index__open">
        <a aria-label={`${words["apps.open"]} ${name}`} href={href}>
          {words["apps.open"]} <StudioLeaving to={href} />
        </a>
      </td>
    </tr>
  );
}
