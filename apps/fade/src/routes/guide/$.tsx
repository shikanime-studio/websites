import { StudioFrame } from "@shikanime-studio/design";
import { readGuide, titleOf } from "@shikanime-studio/foundation/guide";
import { GuidePage } from "@shikanime-studio/foundation/guide/page";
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
      <GuidePage path={_splat} text={Route.useLoaderData()} />
    </StudioFrame>
  );
}
