import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { SendPage } from "../../components/market/SendPage";
import { wordIn } from "../../i18n/messages";
import { marketSearch } from "../../lib/address";

export const Route = createFileRoute("/modules/send")({
  component: Send,
  validateSearch: marketSearch,
  head: () => pageHead(wordIn(currentLanguage(), "market.share"), "Fade"),
});

function Send() {
  return <SendPage asked={Route.useSearch()} />;
}
