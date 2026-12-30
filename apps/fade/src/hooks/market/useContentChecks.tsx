import type { SharedContent } from "@shikanime-studio/fade-sdk/shared-module";
import type { SaidCheck } from "../../components/market/CheckList";
import type { Tried } from "../../lib/plugins/tried";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { TroubleText } from "../../components/effects/TroubleText";
import { isMessageKey, useWords } from "../../i18n/messages";
import { checksOf } from "../../lib/market/checks";
import { useMaking } from "./useMaking";

/** What is checked about a preset or an effect, in the words of the page. */
export function useContentChecks(
  content: SharedContent,
  tried: Tried,
): readonly SaidCheck[] {
  const t = useWords();
  const list = new Intl.ListFormat(formattingTag[useLanguage()]);
  const { making, trouble } = useMaking(tried);
  const nameOf = (module: string): string => {
    const key = `module.${module}`;
    return isMessageKey(key) ? t(key) : module;
  };
  return checksOf(content, making).map(({ says, state, modules }) => ({
    ...{ key: says, state },
    text:
      says === "Known" && modules.length > 0 ? (
        t("market.checkKnownNot", { names: list.format(modules.map(nameOf)) })
      ) : (
        <>
          {t(`market.check${says}`)}
          {says === "Made" && trouble && (
            <span className="block">
              <TroubleText trouble={trouble} />
            </span>
          )}
        </>
      ),
  }));
}
