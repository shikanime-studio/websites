import { studioPageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { DeviceNewsPage } from "../components/pages/DeviceNewsPage";

/** What the settings of another app open, in a window of its own. */
export const Route = createFileRoute("/device-news")({
  component: DeviceNewsPage,
  head: () => studioPageHead("settings", "Accounts"),
});
