import type ZyxDrawPlugin from "../../src/plugin/main";

// Lets specs write `plugins.zyxdraw.settings` inside browser.executeObsidian.
declare module "wdio-obsidian-service" {
  interface InstalledPlugins {
    zyxdraw: ZyxDrawPlugin;
  }
}
