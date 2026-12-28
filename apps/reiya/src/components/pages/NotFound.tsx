import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";

/** The site's own 404: a framed box on the ground. */
export function NotFound() {
  const t = useWords();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center p-6">
      <Card width="100%" maxWidth="36rem" padding={8}>
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="studio-display">404</p>
          <Heading level={1} type="display-3">
            {t("notFound.title")}
          </Heading>
          <Text color="secondary">
            {t("notFound.body")}
          </Text>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button href="/" label={t("notFound.home")} variant="primary" />
            <Button
              href="/explore"
              label={t("notFound.explore")}
              variant="secondary"
            />
          </div>
        </div>
      </Card>
      <p className="text-secondary mt-6 text-xs">{t("notFound.code")}</p>
    </div>
  );
}
