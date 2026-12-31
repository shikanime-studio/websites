import {
  opensOffline,
  saysWhenOffline,
} from "@shikanime-studio/config/offline-tests";

opensOffline({
  "/guide/get-started": "Get started with Boites",
  "/whats-new": "News",
});
saysWhenOffline();
