import type { KnipConfig } from "knip";

const config: KnipConfig = {
  // Part of the E2E runners' Windows orphan-process cleanup
  ignoreBinaries: ["netstat"],
  ignoreDependencies: [
    // Invoked as `npx c8 report` inside scripts/runE2eCoverage.ts
    "c8",
    "@double-great/stylelint-a11y",
    "postcss",
    "postcss-styled-syntax",
    "postcss-syntax",
    "stylelint-config-standard",
    "stylelint-no-unsupported-browser-features",
  ],
  ignore: [
    ".stylelintrc.ts",
    "playwright/playwright.config.ts",
    "server/src/types/declarations/eventassigner-js.ts",
    // Moved in unchanged from the npm packages of the same names, not yet cleaned up
    "server/src/features/assignment/eventassigner-*/**",
    ".claude/hooks/*.ts",
  ],

  rules: {
    unlisted: "off",
    unresolved: "off",
    enumMembers: "off",
  },

  workspaces: {
    ".": {
      entry: ["shared/config/past-events/*.ts"],
    },
  },
};

export default config;
