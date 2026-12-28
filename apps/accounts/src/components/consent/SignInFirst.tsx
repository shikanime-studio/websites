import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";
import { ConsentShell } from "./ConsentShell";

/** Sends who is signed out to sign in, and back here after. */
export function SignInFirst() {
  const t = useWords();
  return (
    <ConsentShell>
      <Heading level={1} type="display-3">
        {t("consent.signInTitle")}
      </Heading>
      <Text color="secondary">{t("consent.signInBody")}</Text>
      <Button
        label={t("consent.signIn")}
        variant="primary"
        onClick={() => {
          window.location.assign(`/login${window.location.search}`);
        }}
      />
    </ConsentShell>
  );
}
