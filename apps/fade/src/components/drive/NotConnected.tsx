import type { Drive } from "../../lib/drive/drives";
import { Banner } from "@astryxdesign/core/Banner";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** That a drive gave no access, and where that is solved. */
export function NotConnected({ drive: { page, says } }: { drive: Drive }) {
  const t = useWords();
  return (
    <Banner
      description={
        says.signIn ? (
          <StudioLeavingLink href={page} target="_blank">
            {t(says.signIn)}
          </StudioLeavingLink>
        ) : undefined
      }
      status="warning"
      title={t(says.notConnected)}
    />
  );
}
