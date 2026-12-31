import {
  opensOffline,
  saysWhenOffline,
} from "@shikanime-studio/config/offline-tests";

opensOffline({
  "/": "All your links on one page.",
  "/shikanime": "@shikanime",
  "/settings": "Settings",
  "/guide": "Links",
  "/legal/privacy": "Privacy",
  "/whats-new": "News",
});
saysWhenOffline();
