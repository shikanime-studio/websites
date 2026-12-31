import { createFileRoute } from "@tanstack/react-router";
import { SendPage } from "../../components/market/SendPage";
import { marketSearch } from "../../lib/address";

export const Route = createFileRoute("/modules/send")({
  component: Send,
  validateSearch: marketSearch,
});

function Send() {
  return <SendPage asked={Route.useSearch()} />;
}
