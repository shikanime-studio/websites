import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { Ticket } from "../../components/tickets/Ticket";
import { wordIn } from "../../i18n/messages";

export const Route = createFileRoute("/inbox/$id")({
  ssr: "data-only",
  component: OpenTicket,
  head: () => pageHead(wordIn(currentLanguage(), "ticket.one"), "Support"),
});

/** A ticket for who treats it, beside the list. */
function OpenTicket() {
  const { id } = Route.useParams();
  // What was begun in one ticket is not for the next.
  return <Ticket as="helper" id={id} key={id} />;
}
