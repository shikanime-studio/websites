import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import { useWords } from "../../i18n/messages";
import { StorageAddress } from "../../lib/storage/storage-address";
import { StorageState } from "./StorageState";

/** Where someone keeps their files, and a way in for who is signed out. */
export function StorageSettings() {
  const t = useWords();
  const user = useStudioUser();
  return (
    <StudioSettingsRows>
      <StudioSetting
        below={user ? <StorageState /> : null}
        hint={t("storage.limits")}
        name={t("storage.newFiles")}
      >
        {user === null ? <SignInButton callbackURL={StorageAddress} /> : null}
      </StudioSetting>
    </StudioSettingsRows>
  );
}
