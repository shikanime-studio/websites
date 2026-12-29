import type { SortieForm } from "../../hooks/useNewSortie";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useWords } from "../../i18n/messages";
import { Panel } from "../pages/Panel";
import { PlaceField } from "../place/PlaceField";
import { WindowFields } from "../planner/WindowFields";
import { KnownDate } from "./KnownDate";

/** The date, or the days to find one in together, and the place. */
export function WhenPanel({
  form: { draft, change, days },
}: {
  form: SortieForm;
}) {
  const t = useWords();
  return (
    <Panel label={t("form.sectionWhen")}>
      <div>
        <SegmentedControl
          label={t("form.dateMode")}
          layout="fill"
          onChange={(value) => {
            change({ knowsDate: value === "known" });
          }}
          value={draft.knowsDate ? "known" : "together"}
        >
          <SegmentedControlItem
            label={t("form.dateTogether")}
            value="together"
          />
          <SegmentedControlItem label={t("form.dateKnown")} value="known" />
        </SegmentedControl>
      </div>
      {draft.knowsDate ? (
        <KnownDate
          onChange={(date) => {
            change({ date });
          }}
          value={draft.date}
        />
      ) : (
        <WindowFields
          onChange={(days) => {
            change({ days });
          }}
          value={days}
        />
      )}
      <PlaceField
        onChange={(place) => {
          change({ place });
        }}
        value={draft.place}
      />
    </Panel>
  );
}
