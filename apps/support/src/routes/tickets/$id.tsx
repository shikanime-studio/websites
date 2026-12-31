import { PageShell, StudioPath } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { Ticket } from "../../components/tickets/Ticket";
import { useWords, wordIn } from "../../i18n/messages";

export const Route = createFileRoute("/tickets/$id")({
  // Read with the cookies of the browser.
  ssr: "data-only",
  component: OwnTicket,
  head: () => pageHead(wordIn(currentLanguage(), "ticket.one"), "Support"),
});

/** A ticket for who wrote it. The server says whether that is who asks. */
function OwnTicket() {
  const t = useWords();
  const { id } = Route.useParams();
  return (
    <>
      <StudioPath
        current={t("ticket.one")}
        levels={[{ href: "/", label: t("app.title") }]}
      />
      <PageShell>
        <div className="max-w-3xl">
          <Ticket as="writer" id={id} key={id} />
        </div>
      </PageShell>
    </>
  );
}
