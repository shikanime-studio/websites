import { readGuide, titleOf } from "@shikanime-studio/app/guide";
import { GuidePage } from "@shikanime-studio/app/guide/page";
import { StudioFrame } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { Navbar } from "../../components/navigation/Navbar";
import { TabBar } from "../../components/navigation/TabBar";

/** Every page of the guide: `/guide`, `/guide/export`. */
export const Route = createFileRoute("/guide/$")({
  loader: ({ params: { _splat = "" } }) => Effect.runPromise(readGuide(_splat)),
  head: ({ params: { _splat = "" } }) => ({
    meta: [{ title: titleOf(_splat, "Fade") }],
  }),
  component: Guide,
});

function Guide() {
  const { _splat } = Route.useParams();
  return (
    <StudioFrame header={<Navbar />} tabs={<TabBar />}>
      <GuidePage html={Route.useLoaderData()} path={_splat} />
    </StudioFrame>
  );
}
