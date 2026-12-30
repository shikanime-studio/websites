import type { Page } from "@playwright/test";
import type { Answer } from "./browser-model";

/** Google and Anthropic, played by the test: nothing is sent to them. */

export interface Sent {
  readonly host: string;
  readonly key: string | undefined;
  readonly body: string;
}

const Providers =
  /^https:\/\/(generativelanguage\.googleapis|api\.anthropic)\.com\//;

/** Takes only `key`, and gives these answers, one after the other. */
export async function playProviders(
  page: Page,
  { key, answers }: { key: string; answers: ReadonlyArray<Answer> },
): Promise<ReadonlyArray<Sent>> {
  const sent: Array<Sent> = [];
  let said = 0;
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  };
  await page.route(Providers, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 200, headers: cors });
    }
    const headers = request.headers();
    const shown = headers["x-goog-api-key"] ?? headers["x-api-key"];
    const { host } = new URL(request.url());
    sent.push({ host, key: shown, body: request.postData() ?? "" });
    if (shown !== key) {
      return route.fulfill({ status: 401, headers: cors, json: {} });
    }
    if (request.method() === "GET") {
      return route.fulfill({ status: 200, headers: cors, json: {} });
    }
    const answer = answers[said++] ?? { calls: [], say: "" };
    const parts = [
      ...answer.calls.map(({ tool, input }, at) => ({
        functionCall: { id: `${said}-${at}`, name: tool, args: input },
      })),
      ...(answer.say === "" ? [] : [{ text: answer.say }]),
    ];
    const event = {
      candidates: [{ finishReason: "STOP", content: { role: "model", parts } }],
    };
    return route.fulfill({
      status: 200,
      headers: { ...cors, "content-type": "text/event-stream" },
      body: `data: ${JSON.stringify(event)}\n\n`,
    });
  });
  return sent;
}
