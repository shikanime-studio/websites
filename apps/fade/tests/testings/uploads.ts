import type { BrowserContext, Route } from "@playwright/test";
import { Buffer } from "node:buffer";
import { developmentSite } from "@shikanime-studio/design/ports";

const Files = `${developmentSite("transfert")}/api/sending/transfers/**`;

/** Where Transfert keeps the files that a page puts behind a link. */
export class Uploads {
  /** How many files it loses before it keeps one. */
  losing = 0;
  /** Whether it takes long, so that there is time to stop. */
  isSlow = false;

  readonly #kept = new Map<string, Map<number, Buffer>>();

  /** The files of one link, by their position. */
  of(link: string): Map<number, Buffer> {
    const files = this.#kept.get(link) ?? new Map<number, Buffer>();
    this.#kept.set(link, files);
    return files;
  }

  async serve(context: BrowserContext) {
    await context.route(Files, (route) => this.#keep(route));
  }

  async #keep(route: Route) {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "authorization, content-type",
      "access-control-allow-methods": "PUT",
    };
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    // It is never answered, as on a connection that hangs.
    if (this.isSlow) return;
    if (this.losing > 0) {
      this.losing--;
      return route.fulfill({ status: 400, headers });
    }
    const [id = "", position = ""] = request.url().split("/").slice(-2);
    const bytes = request.postDataBuffer() ?? Buffer.alloc(0);
    this.of(id).set(Number(position), bytes);
    return route.fulfill({ status: 204, headers });
  }
}
