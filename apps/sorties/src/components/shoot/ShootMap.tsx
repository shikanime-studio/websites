import { useWords } from "../../i18n/messages";
import { mapEmbedUrl } from "../../lib/sortie/sortie";
import { Panel } from "../pages/Panel";

/** Where it is, on a map, once a place is known. */
export function ShootMap({ query }: { query: string }) {
  const t = useWords();
  return query ? (
    <Panel label={t("detail.location")}>
      <iframe
        className="border-border h-52 w-full border"
        loading="lazy"
        src={mapEmbedUrl(query)}
        title={t("detail.location")}
      />
    </Panel>
  ) : null;
}
