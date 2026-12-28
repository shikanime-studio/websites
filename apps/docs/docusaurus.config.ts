import type * as Preset from "@docusaurus/preset-classic";
import type { Config } from "@docusaurus/types";
import { studioApps, studioSite } from "@shikanime-studio/design/apps";
import { themes as prismThemes } from "prism-react-renderer";

const config: Config = {
  title: "Shikanime Studio Docs",
  tagline: "The products of Shikanime Studio and what they run on",
  favicon: "img/favicon.ico",
  url: "https://docs.shikanime.studio",
  baseUrl: "/",
  organizationName: "shikanime-studio",
  projectName: "websites",

  onBrokenLinks: "throw",
  onBrokenMarkdownLinks: "warn",

  themes: ["@docusaurus/theme-mermaid"],
  markdown: {
    mermaid: true,
  },

  presets: [
    [
      "classic",
      {
        docs: {
          routeBasePath: "/",
          sidebarPath: "./sidebars.ts",
          editUrl:
            "https://github.com/shikanime-studio/websites/tree/main/apps/docs",
        },
        blog: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: {
      defaultMode: "dark",
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: "Shikanime Studio",
      items: [
        {
          type: "docSidebar",
          sidebarId: "platform",
          position: "left",
          label: "Start",
        },
        {
          type: "docSidebar",
          sidebarId: "products",
          position: "left",
          label: "Products",
        },
        {
          type: "docSidebar",
          sidebarId: "infrastructure",
          position: "left",
          label: "Infrastructure",
        },
        {
          type: "docSidebar",
          sidebarId: "services",
          position: "left",
          label: "Services",
        },
        {
          type: "docSidebar",
          sidebarId: "contributing",
          position: "left",
          label: "Contributing",
        },
        {
          type: "dropdown",
          position: "right",
          label: "Studio apps",
          items: [studioSite, ...studioApps].map(({ name, href }) => ({
            href,
            label: name,
            target: "_self",
          })),
        },
        {
          href: "https://github.com/shikanime-studio/websites",
          position: "right",
          label: "GitHub",
        },
      ],
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.vsDark,
      additionalLanguages: ["nix", "yaml", "toml", "bash", "json", "diff"],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
