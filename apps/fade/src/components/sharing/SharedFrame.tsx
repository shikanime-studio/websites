import type { ReactNode } from "react";
import { SignInButton, useStudioUser } from "@shikanime-studio/app/auth/client";
import {
  PageShell,
  StudioFrame,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { Navbar } from "../navigation/Navbar";

/** Around the pages of shared projects, which need an account. */
export function SharedFrame({
  address,
  children,
}: {
  /** Where signing in leads back to. */
  address: string;
  children: ReactNode;
}) {
  const t = useWords();
  const user = useStudioUser();
  return (
    <StudioFrame header={<Navbar />}>
      <PageShell>
        {user === null ? (
          <>
            <StudioPageHeader
              title={t("sharing.title")}
              lede={t("sharing.signIn")}
            />
            <SignInButton callbackURL={address} size="md" />
          </>
        ) : (
          children
        )}
      </PageShell>
    </StudioFrame>
  );
}
