import type { Bytes } from "./bytes";
import { latin } from "./bytes";

/**
 * The steps of a photo as XMP, the standard way to keep what a program knows of
 * a photo in its file. Programs that don't know this name keep it as it is.
 */

export const StepsNamespace = "https://fade.shikanime.studio/ns/1.0/";
export const StepsProperty = "steps";

/** Room to write other steps in the same place, as the standard advises. */
const Room = 2048;

const Entities: Readonly<Record<string, string>> = {
  ...{ "&": "&amp;", "<": "&lt;", ">": "&gt;" },
};

/** JSON with only letters that XML and every encoding have. */
const plainJson = (json: string): string =>
  json
    .replace(
      /[^ -~]/g,
      (unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`,
    )
    .replace(/[&<>]/g, (sign) => Entities[sign]!);

/** A packet with these steps, which are JSON without spaces between its parts. */
export const stepsPacket = (steps: string): Bytes =>
  latin(
    [
      `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>`,
      `<x:xmpmeta xmlns:x="adobe:ns:meta/">`,
      `<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">`,
      `<rdf:Description rdf:about="" xmlns:fade="${StepsNamespace}">`,
      `<fade:${StepsProperty}>${plainJson(steps)}</fade:${StepsProperty}>`,
      `</rdf:Description></rdf:RDF></x:xmpmeta>`,
      " ".repeat(Room),
      `<?xpacket end="w"?>`,
    ].join("\n"),
  );
