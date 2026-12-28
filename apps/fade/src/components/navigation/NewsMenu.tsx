import { NewsBell } from "@shikanime-studio/app/news/bell";
import { ACCOUNTS_SITE } from "../../lib/config";

/** What every app of the studio told, in the header of every page. */
export const NewsMenu = () => (
  <NewsBell accountsSite={ACCOUNTS_SITE} app="fade" />
);
