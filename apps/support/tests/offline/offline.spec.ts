import {
  opensOffline,
  saysWhenOffline,
} from "@shikanime-studio/config/offline-tests";

opensOffline({
  "/": "Tell us what you think",
  "/settings": "Settings",
  "/guide": "Support",
  "/legal/privacy": "Privacy",
  "/whats-new": "News",
});
saysWhenOffline();
