import { expect, test } from "@playwright/test";

const kind = "OnlyInThisTest";
const words = /Jean|photo|large/;

/** What broke is told once, without what the error says. */
export function testReportedFailure(address: string) {
  test("an error on the page is told to our server, without its words", async ({
    page,
  }) => {
    const told: string[] = [];
    page.on("request", (request) => {
      const text = request.postData() ?? "";
      const { pathname } = new URL(request.url());
      // Whatever the page itself tells of is not what this looks at.
      if (pathname === "/api/failures" && text.includes(kind)) told.push(text);
    });
    await page.goto(address);
    const answered = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/failures") &&
        (response.request().postData() ?? "").includes(kind),
    );
    // Until the page's scripts run, nobody listens.
    await expect(async () => {
      await page.evaluate((name) => {
        const fail = () => {
          const error = new TypeError("Jean's photo.jpg is too large");
          throw Object.assign(error, { name });
        };
        setTimeout(fail);
        setTimeout(fail);
      }, kind);
      await expect.poll(() => told.length, { timeout: 1000 }).toBe(1);
    }).toPass();
    expect((await answered).status()).toBe(204);
    expect(told).toHaveLength(1);
    expect(told[0]).not.toMatch(words);
  });
}
