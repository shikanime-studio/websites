import type { SortieForm } from "../../hooks/useNewSortie";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useWords } from "../../i18n/messages";
import { isSortieKind } from "../../lib/sortie/sortie";
import { ConventionLine } from "../convention/ConventionLine";
import { Panel } from "../pages/Panel";

/** An outing or a shoot, its name, and what to know about it. */
export function WhatPanel({
  form: { draft, change, faults, statusOf },
}: {
  form: SortieForm;
}) {
  const t = useWords();
  return (
    <Panel label={t("form.kind")}>
      <div>
        <SegmentedControl
          label={t("form.kind")}
          onChange={(value) => {
            if (isSortieKind(value)) change({ kind: value });
          }}
          value={draft.kind}
        >
          <SegmentedControlItem label={t("kind.outing")} value="outing" />
          <SegmentedControlItem label={t("kind.shoot")} value="shoot" />
        </SegmentedControl>
      </div>
      <TextInput
        isRequired
        label={t("form.fieldTitle")}
        onChange={(title) => {
          change({ title });
        }}
        placeholder={t("form.fieldTitlePlaceholder")}
        {...statusOf(faults.title, t("form.fieldRequired"))}
        value={draft.title}
      />
      <ConventionLine
        convention={draft.convention}
        onRemove={() => {
          change({ convention: null });
        }}
      />
      <TextArea
        isOptional
        label={t("form.fieldNotes")}
        onChange={(description) => {
          change({ description });
        }}
        placeholder={t("form.fieldNotesPlaceholder")}
        rows={4}
        value={draft.description}
      />
    </Panel>
  );
}
