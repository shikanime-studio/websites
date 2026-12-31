import { StudioLeavingLink } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { ACCOUNTS_SITE } from "../../lib/config";

/** Where someone chooses their handle, for every app. */
const choice = `${ACCOUNTS_SITE}/settings/profile`;

function NewTabLink({ href, label }: { href: string; label: string }) {
  return (
    <StudioLeavingLink
      className="text-accent text-xs hover:underline"
      href={href}
      target="_blank"
    >
      {label}
    </StudioLeavingLink>
  );
}

/** The address of the page. It is the handle that they have in Accounts. */
export function HandleField({ handle }: { handle: string | null }) {
  const t = useWords();
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">{t("profile.handle")}</p>
      <p className="text-base break-all">
        {handle === null ? t("profile.noHandle") : `@${handle}`}
      </p>
      <p className="text-secondary text-xs">{t("profile.handleHint")}</p>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        {handle === null ? null : (
          <NewTabLink href={`/${handle}`} label={t("profile.open")} />
        )}
        <NewTabLink
          href={choice}
          label={t(
            handle === null ? "profile.chooseHandle" : "profile.changeHandle",
          )}
        />
      </p>
    </div>
  );
}
