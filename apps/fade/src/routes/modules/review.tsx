import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { ReviewPage } from "../../components/market/ReviewPage";
import { wordIn } from "../../i18n/messages";
import { marketSearch } from "../../lib/address";

export const Route = createFileRoute("/modules/review")({
  component: Review,
  validateSearch: marketSearch,
  head: () => pageHead(wordIn(currentLanguage(), "market.review"), "Fade"),
});

function Review() {
  return <ReviewPage asked={Route.useSearch()} />;
}
