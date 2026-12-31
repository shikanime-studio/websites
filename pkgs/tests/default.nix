{
  callPackage,
  lib,
  testers,
}:

# `nix build .#tests.unit` and `nix build .#tests.browser.<app>`. They are no
# checks of the flake: those run on every kind of machine for each change, and
# the browser tests of all apps take an hour.

let
  browser = callPackage ./browser.nix { inherit testers; };
  every = {
    withFirefox = true;
    withWebkit = true;
  };

  models = callPackage ./models.nix { };
  fade = {
    app = "fade";
    # Its server hands on the models that it finds people with. Here it asks
    # itself for them, as Google can't be reached.
    prepare = ''
      cp --recursive --dereference ${models}/mediapipe-models public
      substituteInPlace ../../packages/people/src/model.ts \
        --replace-fail https://storage.googleapis.com "$(node --print '
          require("@shikanime-studio/design/ports").developmentSite("fade")
        ')"
    '';
  };

  # Every app that has browser tests, so that a new one needs nothing here.
  apps = lib.filter (name: lib.pathExists (../../apps + "/${name}/playwright.config.ts")) (
    lib.attrNames (builtins.readDir ../../apps)
  );

  # The browser tests of Fade are many, so GitHub shares them among machines.
  parts = 6;
  part =
    index:
    lib.nameValuePair "fade-${toString index}" (
      fade
      // {
        browsers = every;
        playwrightFlags = [ "--shard=${toString index}/${toString parts}" ];
      }
    );
in
{
  browser = lib.mapAttrs (name: options: browser ({ inherit name; } // options)) (
    lib.genAttrs apps (_: { })
    // {
      accounts = {
        beside = [ "transfert" ];
        # `pnpm test:e2e` does this before it starts the tests.
        prepare = "node scripts/ensure-dev-vars.mjs";
      };
      # It describes every package from its sources.
      docs.whole = true;
      fade = fade // {
        browsers = every;
      };
      # What a pull request waits for.
      fade-short = fade // {
        browsers.withFirefox = true;
        playwrightFlags = [ "--config=playwright.short.config.ts" ];
      };
      reiya.rebuilt = [ "better-sqlite3" ];
      sorties.beside = [
        "accounts"
        "transfert"
      ];
      # Its tests send one of Fade's sample photos.
      transfert.beside = [ "fade" ];
    }
    // lib.listToAttrs (map part (lib.range 1 parts))
  );
  # All that has to be downloaded, for GitHub to do by itself first.
  dependencies = callPackage ./registry.nix { } ../../pnpm-lock.yaml;
  unit = callPackage ./unit.nix { };
}
