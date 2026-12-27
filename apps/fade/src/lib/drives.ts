import { Vfs } from "@shikanime-studio/vfs";
import { layerDrive } from "@shikanime-studio/vfs/drive";
import { layerGoogle } from "@shikanime-studio/vfs/google";
import { Effect, Schema } from "effect";
import { HAS_GOOGLE_DRIVE, TRANSFERT_SITE } from "./config";
import { googleToken } from "./google-access";

/** The drives that Fade knows. Only one is connected at a time. */
export const DriveKindSchema = Schema.Literals(["studio", "google"]);
export type DriveKind = typeof DriveKindSchema.Type;

/** Those that people can choose from. */
export const OfferedDrives: readonly DriveKind[] = HAS_GOOGLE_DRIVE
  ? ["google", "studio"]
  : ["studio"];
export const isOffered = (kind: DriveKind): boolean =>
  OfferedDrives.includes(kind);

interface DriveInfo {
  readonly name: string;
  /** Where its owner sees the files. */
  readonly page: string;
  readonly signedOut: string;
}

export const Drives: Readonly<Record<DriveKind, DriveInfo>> = {
  studio: {
    name: "Transfert",
    page: `${TRANSFERT_SITE}/drive`,
    signedOut: "You are signed out of Transfert, or have no drive.",
  },
  google: {
    name: "Google Drive",
    page: "https://drive.google.com",
    signedOut: "Google Drive needs you to connect again.",
  },
};

const layers = {
  studio: layerDrive({ url: TRANSFERT_SITE }),
  google: layerGoogle({ token: googleToken }),
};

/** The files of a drive. Whether it answers shows when it is asked. */
export const driveOf = (
  kind: DriveKind,
): Effect.Effect<typeof Vfs.Service> => Effect.provide(Vfs, layers[kind]);
