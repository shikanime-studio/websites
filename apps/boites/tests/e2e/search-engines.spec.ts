import { testSearch } from "@shikanime-studio/config/search-page";

testSearch({
  // It has none until Boites is live.
  found: [],
  hidden: ["/", "/bin", "/folders/unknown", "/nothing/here"],
});
