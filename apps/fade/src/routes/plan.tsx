import { createFileRoute } from "@tanstack/react-router";
import { AllowPlanning } from "../components/sortie/AllowPlanning";

export const Route = createFileRoute("/plan")({
  component: AllowPlanning,
});
