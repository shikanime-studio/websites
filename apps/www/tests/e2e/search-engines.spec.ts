import { testSearch } from "@shikanime-studio/config/search-page";

testSearch({
  found: ["/", "/fr/", "/ja/", "/legal/privacy/"],
  hidden: ["/nothing/here"],
  sitemap: "/sitemap-index.xml",
});
