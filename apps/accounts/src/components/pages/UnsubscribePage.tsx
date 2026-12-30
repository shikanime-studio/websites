import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { PageShell } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Ends the emails of whose link it is, or says how that went. */
export function UnsubscribePage({
  outcome,
}: {
  outcome?: "done" | "failed" | undefined;
}) {
  const t = useWords();
  return (
    <PageShell>
      {outcome ? (
        <EmptyState
          actions={
            <Button
              href="/preferences"
              label={t("unsubscribe.settings")}
              variant="secondary"
            />
          }
          description={t(`unsubscribe.${outcome}Body`)}
          title={t(`unsubscribe.${outcome}Title`)}
        />
      ) : (
        <EmptyState
          // It works without scripts, which some mail programs leave out.
          actions={
            <form method="post">
              <input name="page" type="hidden" value="yes" />
              <Button
                label={t("unsubscribe.stop")}
                type="submit"
                variant="primary"
              />
            </form>
          }
          description={t("unsubscribe.body")}
          title={t("unsubscribe.title")}
        />
      )}
    </PageShell>
  );
}
