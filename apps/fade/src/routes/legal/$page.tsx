import { StudioFrame } from "@shikanime-studio/design";
import { LegalPage } from "@shikanime-studio/foundation/legal/page";
import {
  legalHead,
  openLegalPage,
} from "@shikanime-studio/foundation/legal/route";
import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "../../components/navigation/Navbar";
import { TabBar } from "../../components/navigation/TabBar";

/** The legal pages of the studio: `/legal/privacy`. */
export const Route = createFileRoute("/legal/$page")({
  loader: ({ params }) => openLegalPage(params.page),
  head: ({ loaderData }) => legalHead(loaderData, "Fade"),
  component: Legal,
});

function Legal() {
  return (
    <StudioFrame header={<Navbar />} tabs={<TabBar />}>
      <LegalPage {...Route.useLoaderData()} />
    </StudioFrame>
  );
}
