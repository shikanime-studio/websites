import { useStudioWords } from "../../i18n/words";
import { ListIcon } from "../icons/ListIcon";
import { listIds } from "./reading";

/** Without room for the lists: the page that is open, and keys for both. */
export function ReadingBar({
  label,
  name,
  hasParts,
}: {
  label: string;
  name: string | undefined;
  hasParts: boolean;
}) {
  const words = useStudioWords();
  return (
    <div className="studio-reading__bar">
      <button
        className="studio-reading__key studio-reading__key--pages"
        popoverTarget={listIds.pages}
        type="button"
      >
        <ListIcon />
        <span className="studio-reading__hidden">{label}</span>
        <span className="studio-reading__name">{name}</span>
      </button>
      {hasParts ? (
        <button
          className="studio-reading__key studio-reading__key--parts"
          popoverTarget={listIds.parts}
          type="button"
        >
          {words.onThisPage}
        </button>
      ) : null}
    </div>
  );
}
