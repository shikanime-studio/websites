import { testSearch } from "@shikanime-studio/config/search-page";

testSearch({
  found: ["/", "/fr/", "/ja/"],
  hidden: ["/nothing/here"],
  sitemap: "/sitemap-index.xml",
});
