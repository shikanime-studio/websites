/**
 * Worker client — creates and manages an ImageWorker, providing
 * an async API for off-thread image processing.
 */

import type {
  MainToWorkerMessage,
  WorkerToMainMessage,
  RawFrameInfo,
  ExifTagEntry,
} from "./protocol";
import type { DemosaicResult } from "./demosaic";

export class ImageWorkerClient {
  private worker: Worker | null = null;
  private ready = false;

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;

    this.worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
      name: "fade-image-worker",
    });

    this.worker.addEventListener(
      "message",
      (event: MessageEvent<WorkerToMainMessage>) => {
        if (event.data.type === "ready") {
          this.ready = true;
        }
      },
    );

    return this.worker;
  }

  async init(): Promise<void> {
    if (this.ready) return;
    const w = this.ensureWorker();
    return new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        w.removeEventListener("message", handler);
        reject(new Error("Worker init timeout"));
      }, 5000);

      const handler = (event: MessageEvent<WorkerToMainMessage>) => {
        if (event.data.type === "ready") {
          this.ready = true;
          clearTimeout(timeout);
          w.removeEventListener("message", handler);
          resolve();
        }
      };

      w.addEventListener("message", handler);
      w.postMessage({ action: "init" } satisfies MainToWorkerMessage);
    });
  }

  async demosaic(data: ArrayBuffer, mimeType: string): Promise<DemosaicResult> {
    const requestId = generateRequestId();
    this.ensureWorker().postMessage({
      action: "demosaic",
      requestId,
      data,
      mimeType,
    });

    const response = await this.awaitResponse(requestId, [
      "demosaiced",
      "error",
    ]);
    if (response.type !== "demosaiced") {
      throw new Error("Unexpected response type");
    }
    return {
      width: response.width,
      height: response.height,
      pixels: response.pixels,
    };
  }

  async parseRaw(data: ArrayBuffer, mimeType: string): Promise<RawFrameInfo> {
    const requestId = generateRequestId();
    this.ensureWorker().postMessage({
      action: "parseRaw",
      requestId,
      data,
      mimeType,
    });

    const response = await this.awaitResponse(requestId, [
      "rawParsed",
      "error",
    ]);
    if (response.type !== "rawParsed") {
      throw new Error("Unexpected response type");
    }
    return response.frame;
  }

  async getExif(data: ArrayBuffer, mimeType: string): Promise<ExifTagEntry[]> {
    const requestId = generateRequestId();
    this.ensureWorker().postMessage({
      action: "getExif",
      requestId,
      data,
      mimeType,
    });

    const response = await this.awaitResponse(requestId, [
      "exifParsed",
      "error",
    ]);
    if (response.type !== "exifParsed") {
      throw new Error("Unexpected response type");
    }
    return response.tags;
  }

  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.ready = false;
    }
  }

  private awaitResponse<T extends WorkerToMainMessage>(
    requestId: string,
    messageTypes: T["type"][],
    timeoutMs = 30000,
  ): Promise<T> {
    const w = this.ensureWorker();

    return new Promise<T>((resolve, reject) => {
      const timeout = setTimeout(() => {
        w.removeEventListener("message", handler);
        reject(new Error(`Worker timeout for request ${requestId}`));
      }, timeoutMs);

      function handler(event: MessageEvent<WorkerToMainMessage>) {
        const message = event.data;
        if (message.type === "error" && message.requestId === requestId) {
          clearTimeout(timeout);
          w.removeEventListener("message", handler);
          reject(new Error(message.message));
        } else if (
          message.type !== "ready" &&
          message.requestId === requestId &&
          messageTypes.includes(message.type)
        ) {
          clearTimeout(timeout);
          w.removeEventListener("message", handler);
          resolve(message as T);
        }
      }

      w.addEventListener("message", handler);
    });
  }
}

let idCounter = 0;
function generateRequestId(): string {
  return `req_${Date.now()}_${++idCounter}`;
}

export function createImageWorkerClient(): ImageWorkerClient {
  return new ImageWorkerClient();
}
