import { createFileRoute } from "@tanstack/react-router";
import { Ticket } from "../../components/tickets/Ticket";

export const Route = createFileRoute("/inbox/$id")({
  ssr: "data-only",
  component: OpenTicket,
});

/** A ticket for who treats it, beside the list. */
function OpenTicket() {
  const { id } = Route.useParams();
  // What was begun in one ticket is not for the next.
  return <Ticket as="helper" id={id} key={id} />;
}
