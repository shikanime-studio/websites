import {
  opensOffline,
  saysWhenOffline,
} from "@shikanime-studio/config/offline-tests";

opensOffline({
  "/guide/get-started": "Get started with Boites",
  "/legal/privacy": "Privacy",
  "/whats-new": "What's new",
});
saysWhenOffline();
