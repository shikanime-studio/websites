import { opensOffline } from "@shikanime-studio/config/offline-tests";

opensOffline(
  {
    "/shikanime/": "@shikanime",
    "/fr/shikanime": "@shikanime",
    "/william.phetsinorath/": /./,
  },
  "/shikanime/",
);
