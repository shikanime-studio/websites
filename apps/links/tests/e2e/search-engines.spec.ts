import { testSearch } from "@shikanime-studio/config/search-page";

testSearch({
  found: ["/shikanime/", "/fr/shikanime/", "/ja/william.phetsinorath/"],
  hidden: ["/nowhere"],
  sitemap: "/sitemap-index.xml",
});
