import { useAtomValue } from "@effect/atom-react";
import { StudioExplain } from "@shikanime-studio/design";
import { useSearch } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { guideOf } from "../../lib/guide/guide-pages";
import { addressAtom } from "../../lib/plugins/module-atoms";

/** The way to the guide of a tool or a panel, where there is more to say. */
export function Explain({ id, name }: { id: string; name: string }) {
  const t = useWords();
  const { workspace } = useSearch({ strict: false });
  const href = guideOf(useAtomValue(addressAtom(id)), workspace);
  return href === undefined ? null : (
    <StudioExplain href={href} label={t("explain", { name })} />
  );
}
