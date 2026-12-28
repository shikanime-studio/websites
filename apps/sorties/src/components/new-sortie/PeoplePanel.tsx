import type { SortieForm } from "../../hooks/useNewSortie";
import { useWords } from "../../i18n/messages";
import { Panel } from "../Panel";
import { GuestField } from "../people/GuestField";
import { PhotographerField } from "./PhotographerField";

/** Whom to invite, and who takes the pictures of a shoot. */
export function PeoplePanel({
  form,
  unfinished,
  onUnfinished,
}: {
  form: SortieForm;
  unfinished: string;
  onUnfinished: (text: string) => void;
}) {
  const t = useWords();
  const { draft, change } = form;
  return (
    <Panel label={t("form.sectionPeople")}>
      <GuestField
        onChange={(guests) => {
          change({ guests });
        }}
        onUnfinished={onUnfinished}
        unfinished={unfinished}
        value={draft.guests}
      />
      {draft.kind === "shoot" ? <PhotographerField form={form} /> : null}
    </Panel>
  );
}
