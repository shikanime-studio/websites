import type { SortieForm } from "../../hooks/useNewSortie";
import type { GuestItem } from "../../lib/people/guests";
import { useWords } from "../../i18n/messages";
import { Panel } from "../pages/Panel";
import { GuestField } from "../people/GuestField";
import { PhotographerField } from "./PhotographerField";

/** Whom to invite, and who takes the pictures of a shoot. */
export function PeoplePanel({
  form,
  unfinished,
  onUnfinished,
  picked,
  onPicked,
}: {
  form: SortieForm;
  unfinished: string;
  onUnfinished: (text: string) => void;
  picked: readonly GuestItem[];
  onPicked: (next: (picked: readonly GuestItem[]) => GuestItem[]) => void;
}) {
  const t = useWords();
  const { draft, change } = form;
  return (
    <Panel label={t("form.sectionPeople")}>
      <GuestField
        onChange={(next) => {
          change(({ guests }) => ({ guests: next(guests) }));
        }}
        onPicked={onPicked}
        onUnfinished={onUnfinished}
        picked={picked}
        unfinished={unfinished}
        value={draft.guests}
      />
      {draft.kind === "shoot" ? <PhotographerField form={form} /> : null}
    </Panel>
  );
}
