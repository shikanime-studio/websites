import { studioHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import exampleCss from "../../assets/example.css?url";
import { ExampleStage } from "../../components/reference/ExampleStage";

/** A page of its own, which the page about the component shows in a frame. */
export const Route = createFileRoute("/examples/$name")({
  head: ({ params }) => studioHead({ css: exampleCss, title: params.name }),
  component: ExampleRoute,
});

function ExampleRoute() {
  const { name } = Route.useParams();
  return (
    <div className="stage" data-stage>
      <ExampleStage name={name} />
    </div>
  );
}
