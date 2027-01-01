import { expect, test } from "@playwright/test";
import { readHead, testSearch } from "@shikanime-studio/config/search-page";

testSearch({
  found: ["/", "/explore", "/items/1", "/artists/1"],
  hidden: [
    "/explore?q=anything",
    "/following",
    "/settings",
    "/events/no-such-convention",
    "/items/no-such-item",
  ],
  sitemap: "/sitemap.xml",
});

test("every convention is in the sitemap, and says when and where", async ({
  request,
}) => {
  const listed = await (await request.get("/sitemap.xml")).text();
  const conventions = [...listed.matchAll(/<loc>([^<]*\/events\/[^<]*)</g)];
  expect(conventions.length).toBeGreaterThan(0);
  for (const [, address = ""] of conventions) {
    const head = readHead(await (await request.get(address)).text());
    expect(head.robots).toMatch(/^index/);
    expect(head.canonical).toBe(address);
    expect(JSON.parse(head.data[0] ?? "null")).toMatchObject({
      "@type": "Event",
      url: address,
      startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      location: { "@type": "Place" },
    });
  }
});
