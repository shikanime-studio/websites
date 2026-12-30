{
  inputs = {
    devenv = {
      url = "github:cachix/devenv";
      inputs = {
        flake-parts.follows = "flake-parts";
        git-hooks.follows = "git-hooks";
        nixpkgs.follows = "nixpkgs";
      };
    };

    devlib = {
      url = "github:shikanime-labs/devlib";
      inputs = {
        devenv.follows = "devenv";
        nixpkgs.follows = "nixpkgs";
        flake-parts.follows = "flake-parts";
        git-hooks.follows = "git-hooks";
        treefmt-nix.follows = "treefmt-nix";
      };
    };

    flake-parts = {
      url = "github:hercules-ci/flake-parts";
      inputs.nixpkgs-lib.follows = "nixpkgs";
    };

    git-hooks = {
      url = "github:cachix/git-hooks.nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    nixpkgs.url = "github:nixos/nixpkgs/nixpkgs-unstable";

    treefmt-nix = {
      url = "github:numtide/treefmt-nix";
      inputs.nixpkgs.follows = "nixpkgs";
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
      perSystem = { pkgs, ... }: {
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
            templates = [
              "repo:shikanime-labs/gitignore/refs/heads/main/Astro.gitignore"
              "repo:shikanime-labs/gitignore/refs/heads/main/Wrangler.gitignore"
            ];
          };
          packages = with pkgs; [
            google-cloud-sdk
            imagemagick
            taze
          ];
          treefmt.config = {
            programs = {
              sqlfluff = {
                enable = true;
                dialect = "sqlite";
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
                # Drizzle reads its own files again, in the order it wrote them.
                dyff-json.excludes = [ "apps/*/migrations/*" ];
                oxfmt.excludes = [ "apps/*/migrations/*" ];
              };
              global.excludes = [
                "*.gen.ts"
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
      };
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
    };
}
