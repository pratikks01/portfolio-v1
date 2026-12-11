import { defineConfig } from "astro/config";
import profile from "./src/content/profile.json" with { type: "json" };

export default defineConfig({
  site: "https://pratikshastrakar.netlify.app",
  build: { format: "file" },
  integrations: [
    {
      name: "portfolio-resume",
      hooks: {
        "astro:config:setup": ({ injectRoute }) => {
          if (profile.showResume === true) {
            injectRoute({
              pattern: "/resume",
              entrypoint: "./src/features/resume/ResumePage.astro",
            });
          }
        },
      },
    },
  ],
});
