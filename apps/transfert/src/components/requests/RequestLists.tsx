import { useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { requestsAtom } from "../../lib/requests/requests-atoms";
import { LinkRows } from "../links/LinkRows";
import { ReceivedItem } from "./ReceivedItem";
import { RequestItem } from "./RequestItem";

/** What someone asked for, and what others sent them. */
export function RequestLists() {
  const t = useWords();
  const read = useAtomValue(requestsAtom);
  const { received, requests } = getOrElse(read, () => ({
    received: [],
    requests: [],
  }));
  return (
    <>
      <LinkRows rows={received} title={t("received.title")}>
        {(row, place) => <ReceivedItem place={place} row={row} />}
      </LinkRows>
      <LinkRows rows={requests} title={t("requests.title")}>
        {(request, place) => <RequestItem place={place} request={request} />}
      </LinkRows>
    </>
  );
}
