import { readGuide, titleOf } from "@shikanime-studio/foundation/guide";
import { GuidePage } from "@shikanime-studio/foundation/guide/page";
import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";

/** Every page of the guide: `/guide`, `/guide/get-started`. */
export const Route = createFileRoute("/guide/$")({
  loader: ({ params: { _splat = "" } }) => Effect.runPromise(readGuide(_splat)),
  head: ({ params: { _splat = "" } }) => ({
    meta: [{ title: titleOf(_splat, "Transfert") }],
  }),
  component: Guide,
});

function Guide() {
  const { _splat } = Route.useParams();
  return <GuidePage html={Route.useLoaderData()} path={_splat} />;
}
