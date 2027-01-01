import type { BrowserContext, Page } from "@playwright/test";
import type { Answer } from "./browser-model";
import { createHash } from "node:crypto";

/** The providers, played by the test: nothing is sent to them. */

export interface Sent {
  readonly host: string;
  readonly key: string | undefined;
  readonly body: string;
}

const idOf = (name: string) => name.toLowerCase().replaceAll(" ", "-");

/** Where each provider signs people in, gives the key, and has its models. */
const signIns = {
  OpenRouter: {
    hosts: /^https:\/\/openrouter\.ai\//,
    enter: "/auth",
    returnTo: "callback_url",
    give: "/api/v1/auth/keys",
    given: (key: string) => ({ key }),
    list: "/api/v1/models/user",
    model: (name: string, takes: ReadonlyArray<string>) => ({
      ...{ id: `some/${idOf(name)}`, name, supported_parameters: ["tools"] },
      architecture: { input_modalities: takes, output_modalities: ["text"] },
      pricing: { prompt: "0", completion: "0" },
    }),
  },
  "Hugging Face": {
    hosts: /^https:\/\/(router\.)?huggingface\.co\//,
    enter: "/oauth/authorize",
    returnTo: "redirect_uri",
    give: "/oauth/token",
    given: (key: string) => ({ access_token: key }),
    list: "/v1/models",
    model: (name: string, takes: ReadonlyArray<string>) => ({
      id: `some/${name}`,
      architecture: { input_modalities: takes },
      providers: [{ status: "live", supports_tools: true }],
    }),
  },
};
export type SignInName = keyof typeof signIns;

/** Makes a picture of what is asked, or says no with a status. */
export type PictureMaker = (body: string) => Promise<
  | { readonly status: number }
  /** What it made, as base64. */
  | { readonly status: 200; readonly png: string }
>;

/** What a filled part costs with the model below, in dollars. */
export const FillPrice = 0.021;

const pictureModel = (name: string) => ({
  ...{ id: `some/${idOf(name)}`, name },
  architecture: {
    ...{ input_modalities: ["text", "image"], output_modalities: ["image"] },
  },
  supported_parameters: {
    aspect_ratio: { type: "enum", values: ["1:1", "4:3", "3:4"] },
    resolution: { type: "enum", values: ["1K", "2K"] },
    input_references: { type: "range", min: 0, max: 4 },
  },
});

/** What OpenRouter answers about pictures, or null for any other address. */
async function answerPictures(
  path: string,
  body: string,
  { names, make }: { names: ReadonlyArray<string>; make: PictureMaker },
) {
  if (path === "/api/v1/images/models") {
    return { status: 200, json: { data: names.map(pictureModel) } };
  }
  if (path.startsWith("/api/v1/images/models/")) {
    const pricing = [
      ["output_image", FillPrice - 0.002],
      ["input_image", 0.001],
    ].map(([billable, cost]) => ({ billable, unit: "image", cost_usd: cost }));
    return { status: 200, json: { endpoints: [{ pricing }] } };
  }
  if (path !== "/api/v1/images") return null;
  const made = await make(body);
  if (!("png" in made)) return { status: made.status, json: {} };
  return {
    status: 200,
    json: {
      ...{ created: 1, usage: { cost: FillPrice } },
      data: [{ b64_json: made.png, media_type: "image/png" }],
    },
  };
}

/**
 * A provider with its page to sign in. It gives its key only to who began the
 * sign-in, and takes only the headers that it says a page may send.
 */
export async function playSignIn(
  context: BrowserContext,
  provider: SignInName,
  {
    key,
    code,
    answers,
    models = ["Some model"],
    takes = ["text"],
    returns = "agreed",
    pictures,
  }: {
    key: string;
    code: string;
    answers: ReadonlyArray<Answer>;
    /** None when the provider does not say which it has. */
    models?: ReadonlyArray<string>;
    /** What can be sent to them: "text", and "image" for those that see. */
    takes?: ReadonlyArray<string>;
    /** How the person comes back. */
    returns?: "agreed" | "access_denied" | "server_error";
    /** The models that make pictures, and how they make them. */
    pictures?: { names: ReadonlyArray<string>; make: PictureMaker };
  },
): Promise<ReadonlyArray<Sent>> {
  const at = signIns[provider];
  const sent: Array<Sent> = [];
  let challenge: string | null = null;
  let said = 0;
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "authorization, content-type",
  };
  await context.route(at.hosts, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: cors });
    }
    if (url.pathname === at.enter) {
      challenge = url.searchParams.get("code_challenge");
      const back = new URL(url.searchParams.get(at.returnTo) ?? "");
      if (returns === "agreed") {
        back.searchParams.set("code", code);
        back.searchParams.set("state", url.searchParams.get("state") ?? "");
      } else {
        back.searchParams.set("error", returns);
      }
      return route.fulfill({ status: 302, headers: { location: back.href } });
    }
    const body = request.postData() ?? "";
    // Not asked of the page, which may be a window that closes just now.
    const { authorization } = request.headers();
    const shown = authorization?.replace("Bearer ", "");
    sent.push({ host: url.host, key: shown, body });
    if (url.pathname === at.give) {
      const { code: given, code_verifier: verifier } = request.postDataJSON();
      const isRight =
        given === code &&
        createHash("sha256").update(String(verifier)).digest("base64url") ===
          challenge;
      return route.fulfill({
        ...{ status: isRight ? 200 : 403, headers: cors },
        json: isRight ? at.given(key) : {},
      });
    }
    if (shown !== key) {
      return route.fulfill({ status: 401, headers: cors, json: {} });
    }
    if (url.pathname === at.list) {
      return route.fulfill({
        ...{ status: models.length > 0 ? 200 : 503, headers: cors },
        json: { data: models.map((name) => at.model(name, takes)) },
      });
    }
    const pictured =
      pictures && (await answerPictures(url.pathname, body, pictures));
    if (pictured) return route.fulfill({ ...pictured, headers: cors });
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

export const signIn = (page: Page, provider: SignInName) =>
  page.getByRole("link", { name: `Sign in with ${provider}` });

/** Presses the button, and gives the window that it opened. */
export async function pressed(page: Page, provider: SignInName) {
  const opened = page.waitForEvent("popup");
  await signIn(page, provider).click();
  return opened;
}

/** Signs in, after which the window is gone. */
export async function signedIn(page: Page, provider: SignInName) {
  const other = await pressed(page, provider);
  if (!other.isClosed()) await other.waitForEvent("close");
}
