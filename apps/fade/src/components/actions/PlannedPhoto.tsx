import type { Move } from "../../lib/actions/action-settings";
import type { Planned } from "../../lib/actions/run-action";
import { useAtomValue } from "@effect/atom-react";
import { map } from "effect/reactivity/AsyncResult";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { plannedPictureAtom } from "../../lib/actions/planned-pictures";
import { findPlugin } from "../../lib/plugins/plugins";
import { SmallPhoto } from "../edits/SmallPhoto";

interface PlannedPhotoProps {
  planned: Planned;
  isAfter: boolean;
}

/** A photo as it is or will be, and what is moved. A frame marks what stays. */
export function PlannedPhoto({ planned, isAfter }: PlannedPhotoProps) {
  const drawn = useAtomValue(plannedPictureAtom(planned));
  const { moves } = planned;
  const [first] = moves;
  const stays = first === undefined;
  return (
    <figure className="m-0 flex h-full flex-col gap-1">
      <div
        aria-busy={drawn._tag === "Initial"}
        className={`bg-muted flex min-h-0 flex-1 items-center justify-center border-2 ${
          stays ? "border-accent" : "border-transparent"
        }`}
      >
        <SmallPhoto
          drawn={map(drawn, ({ before, after }) => (isAfter ? after : before))}
        />
      </div>
      <figcaption className="truncate text-center text-xs">
        {stays ? <Stays /> : <Moved first={first} count={moves.length} />}
      </figcaption>
    </figure>
  );
}

function Stays() {
  const t = useWords();
  return <strong>{t("actions.stays")}</strong>;
}

/** The first slider that is moved, and how many others are. */
function Moved({ first, count }: { first: Move; count: number }) {
  const t = useWords();
  const words = useModuleWords();
  const amount = useAmount();
  const { module, param, value } = first;
  const plugin = findPlugin(module);
  const name = plugin ? words.param(plugin, param) : param;
  const moved = `${name} ${amount(value)}`;
  return count === 1
    ? moved
    : t("actions.andMore", { moved, count: count - 1 });
}
