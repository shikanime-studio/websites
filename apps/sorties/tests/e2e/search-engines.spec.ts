import { testSearch } from "@shikanime-studio/config/search-page";

testSearch({
  found: ["/"],
  hidden: ["/s/unknown", "/settings", "/nobody-of-this-name"],
});
