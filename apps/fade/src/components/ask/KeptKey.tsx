import type { Kept } from "../../lib/ask/own-key";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet } from "@effect/atom-react";
import { OwnKey } from "@shikanime-studio/harness";
import { useWords } from "../../i18n/messages";
import { changeKeyAtom, removeKeyAtom } from "../../lib/ask/own-key";
import { ModelChoice } from "./ModelChoice";

/** The key itself is never shown again. */
export function KeptKey({ kept: { own, isFirst } }: { kept: Kept }) {
  const t = useWords();
  const change = useAtomSet(changeKeyAtom);
  const remove = useAtomSet(removeKeyAtom);
  const { name, keysAt, hasSignIn } = OwnKey.providers[own.provider];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Text role="status">
          {t(hasSignIn ? "ask.signedIn" : "ask.hasKey", { provider: name })}
        </Text>
        <Button
          label={t(hasSignIn ? "ask.signOut" : "ask.removeKey")}
          onClick={() => remove()}
          size="sm"
          variant="secondary"
        />
      </div>
      <ModelChoice
        model={own.model}
        onChange={(model) => change({ model })}
        provider={own.provider}
      />
      <Switch
        description={t("ask.keyFirstWhy")}
        label={t("ask.keyFirst", { provider: name })}
        onChange={(value) => change({ isFirst: value })}
        value={isFirst}
      />
      {hasSignIn && (
        <Link
          className="inline-flex min-h-10 items-center self-start"
          href={keysAt}
          isExternalLink
          type="supporting"
        >
          {t("ask.account", { provider: name })}
        </Link>
      )}
    </>
  );
}
