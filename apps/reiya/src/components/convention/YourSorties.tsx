import type { SortieLine } from "@shikanime-studio/sorties-sdk/about";
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLeaving, StudioLoading } from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { NotConnected } from "@shikanime-studio/reiya-sdk/contract";
import { startText } from "@shikanime-studio/sorties-sdk/start-text";
import { Cause } from "effect";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { SORTIES_SITE } from "../../lib/config";
import { mySortiesAtom } from "../../rpc/client";
import { ConnectSorties } from "./ConnectSorties";

/** The sorties to this convention that the reader is on, and nobody else's. */
export function YourSorties({ slug }: { slug: string }) {
  // Nothing to show to someone passing by, who has none.
  return useStudioUser() ? <Yours slug={slug} /> : null;
}

function Yours({ slug }: { slug: string }) {
  const t = useWords();
  const atom = mySortiesAtom(slug);
  const result = useAtomValue(atom);
  const retry = useAtomRefresh(atom);

  if (isSuccess(result)) {
    return (
      <Section>
        {result.value.length > 0 ? (
          <Lines sorties={result.value} />
        ) : (
          <p className="text-secondary text-sm">{t("sorties.none")}</p>
        )}
        <p className="text-secondary text-xs">{t("sorties.onlyYou")}</p>
      </Section>
    );
  }
  if (isFailure(result)) {
    return Cause.squash(result.cause) instanceof NotConnected ? (
      <Section>
        <ConnectSorties onAllowed={retry} />
      </Section>
    ) : (
      <Section>
        <p className="text-secondary text-sm">{t("sorties.away")}</p>
        <div>
          <Button
            isLoading={result.waiting}
            label={t("sorties.retry")}
            onClick={retry}
            size="sm"
            variant="secondary"
          />
        </div>
      </Section>
    );
  }
  return (
    <Section>
      <StudioLoading size="sm" />
    </Section>
  );
}

function Section({ children }: { children: ReactNode }) {
  const t = useWords();
  return (
    <section
      aria-labelledby="your-sorties"
      className="flex w-full max-w-2xl flex-col gap-4"
    >
      <h2 className="studio-heading text-xl" id="your-sorties">
        {t("sorties.title")}
      </h2>
      {children}
    </section>
  );
}

function Lines({ sorties }: { sorties: readonly SortieLine[] }) {
  const t = useWords();
  const language = formattingTag[useLanguage()];
  return (
    <ul className="border-border border-t">
      {sorties.map(({ path, title, startsLocal, place, peopleCount }) => (
        <li className="border-border border-b" key={path}>
          <a
            className="flex min-h-11 flex-col gap-1 py-3"
            href={`${SORTIES_SITE}${path}`}
          >
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-semibold">{title}</span>
              <span className="text-secondary shrink-0 font-mono text-xs">
                {t("sorties.people", { count: peopleCount })}
                <StudioLeaving to={`${SORTIES_SITE}${path}`} />
              </span>
            </span>
            <span className="text-secondary truncate text-sm">
              {[
                startsLocal === null
                  ? t("sorties.noDate")
                  : startText(startsLocal, language),
                place,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
