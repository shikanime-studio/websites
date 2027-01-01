import { createFileRoute } from "@tanstack/react-router";
import { AllowWindow } from "../components/navigation/AllowWindow";
import { peoplePermission } from "../lib/studio/studio";

export const Route = createFileRoute("/people")({
  component: () => <AllowWindow permission={peoplePermission} />,
});
