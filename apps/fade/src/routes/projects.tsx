import { createFileRoute } from "@tanstack/react-router";
import { ProjectsPage } from "../components/ProjectsPage";
import { projectsSearch } from "../lib/address";

export const Route = createFileRoute("/projects")({
  component: ProjectsPage,
  validateSearch: projectsSearch,
});
