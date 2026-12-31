import type { Draft } from "../../lib/making/drafts";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";
import { ContentText } from "../market/ContentText";

interface DraftBoxProps {
  draft: Draft;
  /** Whether the next version is being made of it. */
  isBusy: boolean;
  onKeep: () => void;
  onUndo: () => void;
}

/** A version that someone asked for: they keep it, or take it back. */
export function DraftBox({ draft, isBusy, onKeep, onUndo }: DraftBoxProps) {
  const t = useWords();
  const { source, tried, asked, said } = draft;
  const { label } = tried.effect.declaration;
  return (
    <div
      aria-label={t("making.draft")}
      className="bg-muted flex flex-col gap-3 p-3"
      role="group"
    >
      <p className="m-0 font-medium wrap-anywhere">{label}</p>
      <dl className="m-0 flex flex-col gap-2 text-sm">
        <div>
          <dt className="studio-setting__hint">{t("making.asked")}</dt>
          <dd className="m-0 wrap-anywhere">{asked}</dd>
        </div>
        <div>
          <dt className="studio-setting__hint">{t("making.changed")}</dt>
          <dd className="m-0 wrap-anywhere">{said}</dd>
        </div>
      </dl>
      <div className="flex gap-2">
        <Button
          isDisabled={isBusy}
          label={t("making.keep")}
          size="sm"
          variant="primary"
          onClick={onKeep}
        />
        <Button
          isDisabled={isBusy}
          label={t("making.undo")}
          size="sm"
          variant="secondary"
          onClick={onUndo}
        />
      </div>
      <ContentText content={{ _tag: "effect", source }} />
    </div>
  );
}
