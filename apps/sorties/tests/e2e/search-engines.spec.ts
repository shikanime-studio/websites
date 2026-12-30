import { testSearch } from "@shikanime-studio/config/search-page";

testSearch({
  found: ["/"],
  hidden: [
    "/s/unknown",
    "/?for=nobody-of-this-name",
    "/settings",
    "/nobody-of-this-name",
  ],
});
