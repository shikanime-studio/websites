import { currentLanguage } from "@shikanime-studio/design/i18n";
import { Allowed } from "@shikanime-studio/foundation/access/allowed";
import { boitesPermission } from "@shikanime-studio/foundation/boites/permission";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "../components/pages/Panel";
import { useWords, wordIn } from "../i18n/messages";

const APP_NAME = "Transfert";

export const Route = createFileRoute("/boites")({
  component: AllowBoites,
  head: () => pageHead(wordIn(currentLanguage(), "pick.title"), "Transfert"),
});

/** Leads to Accounts, where someone lets Transfert read files of Boites. */
function AllowBoites() {
  const t = useWords();
  return (
    <Panel label={t("pick.title")} title={APP_NAME}>
      <div className="flex flex-col items-start gap-4">
        <Allowed permission={boitesPermission} app={APP_NAME} home="/" />
      </div>
    </Panel>
  );
}
