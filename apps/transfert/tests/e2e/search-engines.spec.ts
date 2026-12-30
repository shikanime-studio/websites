import { testSearch } from "@shikanime-studio/config/search-page";

testSearch({
  found: ["/"],
  hidden: ["/t/unknown", "/drive", "/projects", "/nothing/here"],
});
