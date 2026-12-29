import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "../../components/profile/ProfilePage";

export const Route = createFileRoute("/settings/profile")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: ProfilePage,
});
