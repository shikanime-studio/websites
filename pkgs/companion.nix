{
  callPackage,
  lib,
  makeWrapper,
  nodejs_24,
  stdenvNoCC,
}:

# The program of `packages/companion`, for `nix run .#companion`.

let
  workspace = callPackage ./tests/workspace.nix { } { names = [ "@shikanime-studio/companion" ]; };
in

stdenvNoCC.mkDerivation {
  inherit (workspace) env src;
  inherit ((lib.importJSON ../packages/companion/package.json)) version;
  buildPhase = ''
    runHook preBuild
    export HOME="$TMPDIR/home"
    mkdir -p "$HOME"
    ${workspace.install}
    pnpm --filter @shikanime-studio/companion build
    runHook postBuild
  '';
  # It starts `npx`, which fetches what speaks for each assistant.
  installPhase = ''
    runHook preInstall
    install -D packages/companion/dist/studio-companion.js \
      $out/lib/studio-companion.js
    makeWrapper ${lib.getExe nodejs_24} $out/bin/studio-companion \
      --add-flags $out/lib/studio-companion.js \
      --suffix PATH : ${lib.makeBinPath [ nodejs_24 ]}
    runHook postInstall
  '';
  meta = {
    description = "Lets Codex or Claude on a computer answer in our apps";
    license = lib.licenses.asl20;
    mainProgram = "studio-companion";
  };
  nativeBuildInputs = workspace.nativeBuildInputs ++ [ makeWrapper ];
  pname = "studio-companion";
}
