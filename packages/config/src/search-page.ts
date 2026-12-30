import { expect, test } from "@playwright/test";

const contentIn = /\bcontent="([^"]*)"/;
const hrefIn = /\bhref="([^"]*)"/;

const index = /^index/;
const noindex = /^noindex/;
const everyone = /^User-agent: \*$/m;
const nothing = /^Disallow: \/$/m;
const listed = /^Sitemap: https:\/\/[^\s/]+(\/\S+)$/m;

/** What a search engine reads of a page, before any script runs. */
export const readHead = (html: string) => {
  // Each part is one tag with the text behind it: our pages write a "<" inside
  // a text or a value in another way.
  const parts = html.split("<");
  const tag = (name: string, attribute: string) =>
    parts.find(
      (part) => part.startsWith(`${name} `) && part.includes(attribute),
    ) ?? "";
  const textOf = (part: string) => part.slice(part.indexOf(">") + 1);
  const title = parts.find((part) => part.startsWith("title"));
  return {
    robots: contentIn.exec(tag("meta", 'name="robots"'))?.[1],
    description: contentIn.exec(tag("meta", 'name="description"'))?.[1],
    picture: contentIn.exec(tag("meta", 'property="og:image"'))?.[1],
    canonical: hrefIn.exec(tag("link", 'rel="canonical"'))?.[1],
    title: title === undefined ? undefined : textOf(title),
    /** As text, one for each script. */
    data: parts
      .filter(
        (part) =>
          part.startsWith("script ") &&
          part.includes('type="application/ld+json"'),
      )
      .map(textOf),
  };
};

/** Which pages of an app may be found, and which may not. */
export function testSearch({
  found,
  hidden,
  sitemap,
}: {
  /** Addresses that people may find. */
  found: readonly string[];
  /** Addresses of what belongs to someone, or that lead nowhere. */
  hidden: readonly string[];
  /** Where the list of pages is, if the app has one. */
  sitemap?: string;
}) {
  test("a search engine may show the public pages, once each", async ({
    request,
    baseURL,
  }) => {
    for (const path of found) {
      // It asks for no language, and may come with what others added.
      const answer = await request.get(`${path}?utm_source=somewhere`, {
        headers: { "accept-language": "" },
      });
      expect(answer.status(), path).toBe(200);
      const head = readHead(await answer.text());
      expect(head.robots, path).toMatch(index);
      expect(head.title, path).toBeTruthy();
      expect(head.description, path).toBeTruthy();
      expect(head.canonical, path).toBeDefined();
      expect(new URL(head.canonical!, baseURL).pathname).toBe(path);
      expect(new URL(head.canonical!, baseURL).search).toBe("");
      const picture = new URL(head.picture ?? "", baseURL).pathname;
      const drawn = await request.get(picture);
      expect(drawn.headers()["content-type"], picture).toBe("image/png");
      for (const text of head.data) {
        expect(JSON.parse(text)).toHaveProperty(["@type"]);
      }
    }
  });

  for (const path of hidden) {
    test(`a search engine leaves out ${path}`, async ({ request }) => {
      const head = readHead(await (await request.get(path)).text());
      expect(head.robots).toMatch(noindex);
      expect(head.canonical).toBeUndefined();
    });
  }

  test("robots.txt lets search engines in, so that they read the rest", async ({
    request,
  }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toMatch(everyone);
    expect(robots).not.toMatch(nothing);
    expect(listed.exec(robots)?.[1]).toBe(sitemap);
  });
}
