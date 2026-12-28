import { createFileRoute } from "@tanstack/react-router";
import { CompatibilityPage } from "../components/compatibility/CompatibilityPage";

export const Route = createFileRoute("/compatibility")({
  component: CompatibilityPage,
});
