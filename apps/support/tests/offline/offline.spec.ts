import {
  opensOffline,
  saysWhenOffline,
} from "@shikanime-studio/config/offline-tests";

opensOffline({
  "/": "How can we help?",
  "/settings": "Settings",
  "/guide": "Support",
  "/legal/privacy": "Privacy",
  "/whats-new": "News",
});
saysWhenOffline();
