import { LegalPage } from "@shikanime-studio/foundation/legal/page";
import {
  legalHead,
  openLegalPage,
} from "@shikanime-studio/foundation/legal/route";
import { createFileRoute } from "@tanstack/react-router";

/** The legal pages of the studio: `/legal/privacy`. */
export const Route = createFileRoute("/legal/$page")({
  loader: ({ params }) => openLegalPage(params.page),
  head: ({ loaderData }) => legalHead(loaderData, "Transfert"),
  component: Legal,
});

function Legal() {
  return <LegalPage {...Route.useLoaderData()} />;
}
