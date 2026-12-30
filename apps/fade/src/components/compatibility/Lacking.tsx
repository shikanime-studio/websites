import type { Feature } from "../../lib/compatibility/features";
import { useAtomValue } from "@effect/atom-react";
import {
  StudioUnsupported,
  StudioUnsupportedNotice,
} from "@shikanime-studio/design";
import { useSearch } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { findingAtom } from "../../lib/compatibility/compatibility-atoms";
import { searchOf } from "../../lib/workspace/workspaces";

/**
 * What can't be done because this browser lacks a feature, with what helps as
 * the compatibility settings say it. Beside a greyed key it is a sign, and in
 * place of something larger a notice.
 */
export function Lacking({
  feature,
  id,
  isNotice = false,
  what,
}: {
  feature: Feature;
  /** For the `aria-describedby` of what is greyed. */
  id?: string | undefined;
  isNotice?: boolean;
  what: string;
}) {
  const t = useWords();
  const { workspace } = useSearch({ strict: false });
  const finding = AsyncResult.getOrElse(
    useAtomValue(findingAtom(feature)),
    () => null,
  );
  const advice =
    finding && !finding.isWorking ? finding.advice : "compat.checking";
  const Sign = isNotice ? StudioUnsupportedNotice : StudioUnsupported;
  return (
    <Sign
      help={t(advice)}
      id={id}
      link={{
        href: `/settings${searchOf(workspace)}#compatibility`,
        label: t("compat.see"),
      }}
      what={what}
    />
  );
}
