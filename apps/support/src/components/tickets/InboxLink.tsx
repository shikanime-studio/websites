import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { partAtom } from "../../rpc/client";

/** The way to everyone's tickets, for who may treat them. */
export function InboxLink() {
  const t = useWords();
  const part = getOrElse(useAtomValue(partAtom), () => "visitor");
  if (part !== "helper") return null;
  return <Button href="/inbox" label={t("home.inbox")} variant="secondary" />;
}
