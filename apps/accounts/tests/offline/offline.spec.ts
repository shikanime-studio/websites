import {
  opensOffline,
  saysWhenOffline,
} from "@shikanime-studio/config/offline-tests";

opensOffline({ "/": /account/, "/login": "Welcome back" });
saysWhenOffline();
