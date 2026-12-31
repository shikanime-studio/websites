import type { SentModule } from "@shikanime-studio/fade-sdk/shared-module";
import { useSentWords } from "../../hooks/market/useSentWords";
import { useWords } from "../../i18n/messages";
import { hasLink } from "../../lib/market/sent";
import { PassModuleOn } from "./PassModuleOn";
import { TakeAway } from "./TakeAway";

/** All that someone sent, also from another device, and how each fared. */
export function SentModules({ sent }: { sent: readonly SentModule[] }) {
  const t = useWords();
  const wordsOf = useSentWords();
  if (sent.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <h2 className="studio-label m-0">{t("market.yours")}</h2>
      <ul aria-label={t("market.yours")} className="m-0 list-none p-0">
        {sent.map((one) => {
          const { module, words, state } = one;
          const isLinked = hasLink(one);
          return (
            <li
              key={module}
              aria-label={words.name}
              className="border-border flex flex-wrap items-center gap-3 border-b py-2"
            >
              <div className="min-w-0 flex-1 basis-60">
                <p className="m-0 font-medium">{words.name}</p>
                <p className="studio-setting__hint m-0 wrap-anywhere">
                  {wordsOf(one)}
                </p>
              </div>
              {isLinked && <PassModuleOn module={module} name={words.name} />}
              <TakeAway
                isDisabled={!isLinked && state !== "waiting"}
                module={module}
                name={words.name}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
