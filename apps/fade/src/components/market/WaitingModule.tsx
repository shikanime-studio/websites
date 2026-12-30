import type { WaitingVersion } from "@shikanime-studio/fade-sdk/shared-module";
import type { MarketAsked } from "../../lib/address";
import { Link } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { ReviewVersion } from "./ReviewVersion";

interface WaitingModuleProps {
  version: WaitingVersion;
  asked: MarketAsked;
  isOpen: boolean;
}

/** One that waits for an admin. A press on its name opens it. */
export function WaitingModule({ version, asked, isOpen }: WaitingModuleProps) {
  const t = useWords();
  const { module, number, words, content, before } = version;
  const { name, author } = words;
  const kind = t(
    content._tag === "preset" ? "market.kindPreset" : "market.kindEffect",
  );
  return (
    <li
      aria-label={name}
      className="border-border flex flex-col gap-3 border p-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="m-0 min-w-0 text-base font-medium">
          <Link
            aria-expanded={isOpen}
            className="flex min-h-11 items-center wrap-anywhere sm:min-h-0"
            replace
            resetScroll={false}
            search={{ ...asked, module }}
            to="/modules/review"
          >
            {name}
          </Link>
        </h2>
        <span className="studio-setting__hint">
          {t("market.version", { number, kind, author })}
          {" · "}
          {before
            ? t("market.isUpdate", { number: before.number })
            : t("market.isNew")}
        </span>
      </div>
      {isOpen && <ReviewVersion key={number} version={version} />}
    </li>
  );
}
