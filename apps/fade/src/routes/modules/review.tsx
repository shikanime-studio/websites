import { createFileRoute } from "@tanstack/react-router";
import { ReviewPage } from "../../components/market/ReviewPage";
import { marketSearch } from "../../lib/address";

export const Route = createFileRoute("/modules/review")({
  component: Review,
  validateSearch: marketSearch,
});

function Review() {
  return <ReviewPage asked={Route.useSearch()} />;
}
