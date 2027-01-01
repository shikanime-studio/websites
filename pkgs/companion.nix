{
  aws-lc,
  bun,
  gphoto2,
  lib,
  libgphoto2,
  makeWrapper,
  runCommand,
  rustPlatform,
  symlinkJoin,
}:

# The program of `packages/companion`, for `nix run .#companion`. The app with an
# icon is built by `.github/workflows/companion.yaml`, as each system wants it.

let
  # Sony's a7C II is known by name only after 2.5.34. Goes with the next release.
  cameras = gphoto2.override {
    libgphoto2 = libgphoto2.overrideAttrs (
      {
        postPatch ? "",
        ...
      }:
      {
        postPatch = postPatch + ''
          substituteInPlace camlibs/ptp2/library.c --replace-fail \
            '{"Sony:ILCE-7C (Control)",' \
            '{"Sony:ILCE-7CM2 (Control)", 0x054c, 0x0e8c, PTP_CAP|PTP_CAP_PREVIEW},
             {"Sony:ILCE-7C (Control)",'
        '';
      }
    );
  };
  root = ../packages/companion;
  manifest = (lib.importTOML (root + "/Cargo.toml")).workspace.package;

  # As its tests want it, with no camera or assistant of its own.
  program = rustPlatform.buildRustPackage {
    inherit (manifest) version;
    buildAndTestSubdir = "program";
    cargoLock.lockFile = root + "/Cargo.lock";
    # Of nixpkgs, which doesn't let a crate build its own.
    env.AWS_LC_SYS_SYSTEM_DIR = symlinkJoin {
      name = "aws-lc";
      paths = [
        (lib.getDev aws-lc)
        (lib.getLib aws-lc)
      ];
    };
    pname = "studio-companion";
    src = lib.fileset.toSource {
      inherit root;
      fileset = lib.fileset.intersection (lib.fileset.gitTracked ../.) (
        lib.fileset.unions [
          (root + "/Cargo.lock")
          (root + "/Cargo.toml")
          (root + "/adapters")
          (root + "/desktop")
          (root + "/program")
          (root + "/src/messages.json")
        ]
      );
    };
  };
in

runCommand "studio-companion-${manifest.version}"
  {
    meta = {
      description = "Connects Codex, Claude or a camera on a computer to our apps";
      license = lib.licenses.asl20;
      mainProgram = "studio-companion";
    };
    nativeBuildInputs = [ makeWrapper ];
    passthru = { inherit program; };
  }
  ''
    # It starts `gphoto2`, which speaks with cameras, and Bun, which runs what
    # speaks for each assistant. Elsewhere it fetches Bun, made for a usual Linux.
    makeWrapper ${lib.getExe' program "studio-companion"} $out/bin/studio-companion \
      --set-default STUDIO_RUNNER ${lib.getExe bun} \
      --suffix PATH : ${lib.makeBinPath [ cameras ]}
  ''
