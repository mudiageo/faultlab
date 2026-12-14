import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "src",
  testMatch: /.*\.e2e\.(ts|js)/,
  webServer: {
    command: "pnpm run build && pnpm run preview",
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
  use: {
    baseURL: "http://localhost:4173",
  },
});
