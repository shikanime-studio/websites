import type { Planned } from "@shikanime-studio/sorties-sdk/plans";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { usePlanningWords } from "../../planning/words";
import { LinkReady } from "../sending/LinkReady";

/** The link of a new sortie, to pass on to whoever comes along. */
export function SortiePlanned({
  site,
  sortie: { path, title },
  onClose,
}: {
  /** Where Sorties is. */
  readonly site: string;
  readonly sortie: Planned;
  readonly onClose: () => void;
}) {
  const t = usePlanningWords();
  const url = `${site}${path}`;
  return (
    <div className="flex flex-col gap-3" role="status">
      <LinkReady
        again={t("planning.done")}
        hint={t("planning.hint")}
        name={title}
        onAgain={onClose}
        url={url}
      />
      <StudioLeavingButton
        href={url}
        label={t("planning.open")}
        target="_blank"
        variant="ghost"
      />
    </div>
  );
}
