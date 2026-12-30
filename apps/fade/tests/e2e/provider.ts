import type { BrowserContext, Page } from "@playwright/test";
import type { Answer } from "./browser-model";
import { createHash } from "node:crypto";

/** The providers, played by the test: nothing is sent to them. */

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

/**
 * OpenRouter, with its page to sign in. It gives its key only to who began the
 * sign-in, and takes only the headers that it says a page may send.
 */
export async function playOpenRouter(
  context: BrowserContext,
  {
    key,
    code,
    answers,
    agrees = true,
  }: {
    key: string;
    code: string;
    answers: ReadonlyArray<Answer>;
    agrees?: boolean;
  },
): Promise<ReadonlyArray<Sent>> {
  const sent: Array<Sent> = [];
  let challenge: string | null = null;
  let said = 0;
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "authorization, content-type",
  };
  await context.route("https://openrouter.ai/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: cors });
    }
    if (url.pathname === "/auth") {
      challenge = url.searchParams.get("code_challenge");
      const back = new URL(url.searchParams.get("callback_url") ?? "");
      if (agrees) {
        back.searchParams.set("code", code);
        back.searchParams.set("state", url.searchParams.get("state") ?? "");
      }
      return route.fulfill({ status: 302, headers: { location: back.href } });
    }
    const body = request.postData() ?? "";
    const shown = (await request.headerValue("authorization"))?.replace(
      "Bearer ",
      "",
    );
    sent.push({ host: url.host, key: shown, body });
    if (url.pathname === "/api/v1/auth/keys") {
      const { code: given, code_verifier: verifier } = request.postDataJSON();
      const isRight =
        given === code &&
        createHash("sha256").update(String(verifier)).digest("base64url") ===
          challenge;
      return route.fulfill({
        ...{ status: isRight ? 200 : 403, headers: cors },
        json: isRight ? { key } : {},
      });
    }
    if (shown !== key) {
      return route.fulfill({ status: 401, headers: cors, json: {} });
    }
    const { calls, say } = answers[said++] ?? { calls: [], say: "" };
    const chunk = {
      ...{ id: "gen-1", object: "chat.completion.chunk", created: 1 },
      model: "some/model",
      choices: [
        {
          index: 0,
          delta: {
            ...{ role: "assistant", content: say },
            ...(calls.length > 0 && {
              tool_calls: calls.map(({ tool, input }, index) => ({
                ...{ index, id: `call-${said}-${index}`, type: "function" },
                function: { name: tool, arguments: JSON.stringify(input) },
              })),
            }),
          },
          finish_reason: calls.length > 0 ? "tool_calls" : "stop",
        },
      ],
    };
    return route.fulfill({
      status: 200,
      headers: { ...cors, "content-type": "text/event-stream" },
      body: `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`,
    });
  });
  return sent;
}
