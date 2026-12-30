import type { Kept } from "../../lib/ask/own-key";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomSet } from "@effect/atom-react";
import { StudioSetting } from "@shikanime-studio/design/settings";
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
      <StudioSetting
        below={
          hasSignIn && (
            <Link
              className="inline-flex min-h-10 items-center"
              href={keysAt}
              isExternalLink
              type="supporting"
            >
              {t("ask.account", { provider: name })}
            </Link>
          )
        }
        hint={
          <span role="status">
            {t(hasSignIn ? "ask.signedIn" : "ask.hasKey", { provider: name })}
          </span>
        }
        name={hasSignIn ? name : t("ask.key")}
      >
        <Button
          label={t(hasSignIn ? "ask.signOut" : "ask.removeKey")}
          onClick={() => remove()}
          size="sm"
          variant="secondary"
        />
      </StudioSetting>
      <ModelChoice
        model={own.model}
        onChange={(model) => change({ model })}
        provider={own.provider}
      />
      <StudioSetting
        hint={t("ask.keyFirstWhy")}
        name={t("ask.keyFirst", { provider: name })}
      >
        <Switch
          isLabelHidden
          label={t("ask.keyFirst", { provider: name })}
          onChange={(value) => change({ isFirst: value })}
          value={isFirst}
        />
      </StudioSetting>
    </>
  );
}
