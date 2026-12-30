{
  inputs = {
    devenv = {
      inputs = {
        flake-parts.follows = "flake-parts";
        git-hooks.follows = "git-hooks";
        nixpkgs.follows = "nixpkgs";
      };
      url = "github:cachix/devenv";
    };
    devlib = {
      inputs = {
        devenv.follows = "devenv";
        flake-parts.follows = "flake-parts";
        git-hooks.follows = "git-hooks";
        nixpkgs.follows = "nixpkgs";
        treefmt-nix.follows = "treefmt-nix";
      };
      url = "github:shikanime-labs/devlib";
    };
    flake-parts = {
      inputs.nixpkgs-lib.follows = "nixpkgs";
      url = "github:hercules-ci/flake-parts";
    };
    git-hooks = {
      inputs.nixpkgs.follows = "nixpkgs";
      url = "github:cachix/git-hooks.nix";
    };
    nixpkgs.url = "github:nixos/nixpkgs/nixpkgs-unstable";
    treefmt-nix = {
      inputs.nixpkgs.follows = "nixpkgs";
      url = "github:numtide/treefmt-nix";
    };
  };
  nixConfig = {
    extra-substituters = [
      "https://cachix.cachix.org"
      "https://devenv.cachix.org"
      "https://shikanime.cachix.org"
      "https://shikanime-studio.cachix.org"
    ];
    extra-trusted-public-keys = [
      "cachix.cachix.org-1:eWNHQldwUO7G2VkjpnjDbWwy4KQ/HNxht7H4SSoMckM="
      "devenv.cachix.org-1:w1cLUi8dv3hnoSPGAuibQv+f9TZLr6cv/Hm9XgU50cw="
      "shikanime.cachix.org-1:OrpjVTH6RzYf2R97IqcTWdLRejF6+XbpFNNZJxKG8Ts="
      "shikanime-studio.cachix.org-1:KxV6aDFU81wzoR9u6pF1uq0dQbUuKbodOSP8/EJHXO0="
    ];
  };
  outputs =
    inputs@{
      devenv,
      devlib,
      flake-parts,
      git-hooks,
      treefmt-nix,
      ...
    }:
    flake-parts.lib.mkFlake { inherit inputs; } {
      imports = [
        devenv.flakeModule
        devlib.flakeModule
        git-hooks.flakeModule
        treefmt-nix.flakeModule
      ];
      perSystem = { inputs', pkgs, ... }: {
        devenv.shells.default = {
          imports = [
            devlib.devenvModules.git
            devlib.devenvModules.javascript
            devlib.devenvModules.nix
            devlib.devenvModules.shell
          ];
          gitignore = {
            content = [
              "apps/fade/.tanstack"
              "apps/fade/playwright-report"
              "apps/fade/test-results"
            ];
            templates = [ "repo:shikanime-labs/gitignore/refs/heads/main/Wrangler.gitignore" ];
          };
          packages = with pkgs; [
            google-cloud-sdk
            imagemagick
            taze
          ];
          treefmt.config = {
            programs = {
              sqlfluff = {
                dialect = "sqlite";
                enable = true;
              };
              sqlfluff-lint.enable = true;
              typos.configFile =
                let
                  format = pkgs.formats.toml { };
                  settings = {
                    files.extend-exclude = [
                      "apps/accounts/src/worker-configuration.d.ts"
                      "apps/boites/src/worker-configuration.d.ts"
                      "apps/hakurei/src/worker-configuration.d.ts"
                      "apps/links/src/worker-configuration.d.ts"
                      "apps/reiya/src/worker-configuration.d.ts"
                      "apps/transfert/src/worker-configuration.d.ts"
                      "apps/www/src/worker-configuration.d.ts"
                    ];
                  };
                  configFile = format.generate "typos.toml" settings;
                in
                "${configFile}";
              wgslfmt.enable = true;
            };
            settings = {
              formatter = {
                # What people read is worded by hand, down to the spaces
                # between Japanese and numbers.
                autocorrect.excludes = [
                  "*.ts"
                  "*.tsx"
                  "apps/www/src/content/*"
                ];
                # Drizzle reads its own files again, in the order it wrote them,
                # and a mark between two statements must stay where it is.
                oxfmt.excludes = [ "apps/*/migrations/*" ];
                sqlfluff.excludes = [ "apps/*/migrations/*" ];
                sqlfluff-lint.excludes = [ "apps/*/migrations/*" ];
              };
              global.excludes = [
                "*.gen.ts"
                "*.svg"
                ".github/workflows/*"
                "apps/*/node_modules/*"
                "packages/*/dist/*"
                "packages/*/node_modules/*"
                "packages/design/src/theme/studio.css"
                "packages/design/src/theme/studio.d.ts"
                "packages/design/src/theme/studio.js"
                "packages/design/src/theme/studio.variants.d.ts"
                "packages/mcp/src/apps/fade-commands.json"
                "pnpm-lock.yaml"
              ];
            };
          };
        };
        legacyPackages.tests = pkgs.callPackage ./pkgs/tests {
          inherit (inputs'.devlib.legacyPackages) testers;
        };
      };
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
    };
}
