import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import { useWords } from "../../i18n/messages";
import { StorageState } from "./StorageState";

/** Where the settings have this, to come back to. */
const Address = "/settings?section=storage";

/** The Google Drive of whoever is signed in, and a way in for others. */
export function StorageSettings() {
  const t = useWords();
  const user = useStudioUser();
  return (
    <StudioSettingsRows>
      <StudioSetting
        below={user ? <StorageState address={Address} /> : null}
        hint={t("storage.limits")}
        name="Google Drive"
      >
        {user === null ? <SignInButton callbackURL={Address} /> : null}
      </StudioSetting>
    </StudioSettingsRows>
  );
}
