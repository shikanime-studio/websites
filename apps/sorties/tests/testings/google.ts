import type { Server } from "node:http";
import { Buffer } from "node:buffer";
import { createServer } from "node:http";

/**
 * A stand-in for Google Calendar, which no test can sign in to. A token is
 * "busy:" and the hours of the day, in UTC, at which its owner is busy on
 * every day: "busy:8-12,14-16". With "no:" it is what Google says no with.
 */
export const googlePort = 3108;

export const tokenNo = (reason: string): string => `no:${reason}`;

export const tokenBusy = (hours: string): string => `busy:${hours}`;

const DAY = 24 * 60 * 60 * 1000;

function busyTimes(token: string, from: number, to: number) {
  const hours = token
    .replace("busy:", "")
    .split(",")
    .filter(Boolean)
    .map((range) => range.split("-").map(Number));
  const days = [];
  for (let day = Math.floor(from / DAY) * DAY; day < to; day += DAY) {
    days.push(day);
  }
  return days.flatMap((day) =>
    hours.map(([start = 0, end = 0]) => ({
      start: new Date(day + start * 3_600_000).toISOString(),
      end: new Date(day + end * 3_600_000).toISOString(),
    })),
  );
}

export function startGoogle(): Promise<Server> {
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const body = JSON.parse(Buffer.concat(chunks).toString()) as {
        timeMin: string;
        timeMax: string;
      };
      const token = (request.headers.authorization ?? "").replace(
        "Bearer ",
        "",
      );
      response.setHeader("content-type", "application/json");
      if (
        request.url === "/calendar/v3/freeBusy" &&
        token.startsWith("busy:")
      ) {
        const busy = busyTimes(
          token,
          Date.parse(body.timeMin),
          Date.parse(body.timeMax),
        );
        response.end(JSON.stringify({ calendars: { primary: { busy } } }));
      } else if (token.startsWith("no:")) {
        const reason = token.replace("no:", "");
        response.statusCode = 403;
        response.end(JSON.stringify({ error: { errors: [{ reason }] } }));
      } else if (
        request.url?.startsWith("/calendar/v3/calendars/primary/events")
      ) {
        response.end(
          JSON.stringify({
            id: "event-1",
            htmlLink: "https://calendar.google.com/event-1",
          }),
        );
      } else {
        response.statusCode = 401;
        response.end("{}");
      }
    });
  });
  return new Promise((resolve) => {
    server.listen(googlePort, () => {
      resolve(server);
    });
  });
}
