import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useLanguage } from "@shikanime-studio/design/i18n";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import { useIsNotConnected } from "../../hooks/useIsNotConnected";
import { useWords } from "../../i18n/messages";
import { messageOf } from "../../lib/drive/drive-message";
import { useDrivePlace } from "../../lib/drive/drive-place";
import { refusalOf } from "../../lib/drive/refusal";
import { ConnectProjects } from "../projects/ConnectProjects";
import { StorageChoice } from "../storage/StorageChoice";

/** Says why a folder does not open, with the way on. */
export function NoFolder({ error }: { error: unknown }) {
  const t = useWords();
  const language = useLanguage();
  const { address, project } = useDrivePlace();
  const isSignedIn = Boolean(useStudioUser());
  const isNotConnected = useIsNotConnected();
  switch (refusalOf(error, { project, isSignedIn, isNotConnected })) {
    case "connect":
      return (
        <div className="flex flex-col gap-4">
          <h1 className="studio-heading">{t("projects.one")}</h1>
          <ConnectProjects address={address} />
        </div>
      );
    case "members":
      return (
        <EmptyState
          actions={
            // Who is signed in was refused as who they are.
            isSignedIn ? (
              <Button href="/projects" label={t("projects.all")} />
            ) : (
              <SignInButton callbackURL={address} size="md" />
            )
          }
          description={t("projects.deniedBody")}
          headingLevel={1}
          title={t("projects.deniedTitle")}
        />
      );
    case "private":
      return isSignedIn ? (
        <div className="flex flex-col gap-4">
          <h1 className="studio-heading">{t("storage.none")}</h1>
          <StorageChoice address={address} />
        </div>
      ) : (
        <EmptyState
          actions={<SignInButton callbackURL={address} size="md" />}
          description={t("drive.deniedBody")}
          headingLevel={1}
          title={t("drive.deniedTitle")}
        />
      );
    case "unreadable":
      return (
        <EmptyState
          actions={<Button href={address} label={t("drive.open")} />}
          description={t(...messageOf(error, language))}
          headingLevel={1}
          title={t("drive.noFolder")}
        />
      );
  }
}
