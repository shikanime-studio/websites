import { StudioContentLoading } from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { createFileRoute } from "@tanstack/react-router";
import { ProfileEditor } from "../components/profile/ProfileEditor";
import { useMyProfile } from "../hooks/useMyProfile";
import { useWords } from "../i18n/messages";

export const Route = createFileRoute("/profile")({
  component: ProfileEditorPage,
});

function ProfileEditorPage() {
  const t = useWords();
  const user = useStudioUser();
  const form = useMyProfile();
  if (user === null) {
    return (
      <div className="studio-shell py-16 text-center">
        <p className="text-secondary text-sm">{t("profile.signIn")}</p>
      </div>
    );
  }
  return (
    <div className="studio-shell max-w-2xl py-10">
      <header className="flex flex-col gap-1.5">
        <p className="studio-label">{t("profile.kicker")}</p>
        <h1 className="studio-title">{t("profile.title")}</h1>
        <p className="text-secondary text-sm">{t("profile.intro")}</p>
      </header>
      {user === undefined || !form.isKnown ? (
        <div className="mt-6">
          <StudioContentLoading />
        </div>
      ) : (
        <ProfileEditor form={form} />
      )}
    </div>
  );
}
