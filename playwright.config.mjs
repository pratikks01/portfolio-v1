import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4333";
const channel = process.env.PLAYWRIGHT_CHANNEL;

export default defineConfig({
  testDir: "./tests/browser",
  reporter: "list",
  use: { baseURL, ...(channel && { channel }), trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4333 --ignore-lock",
    url: baseURL,
  },
});
