import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { projectSchema } from "./content/schema";

export const collections = {
  projects: defineCollection({
    loader: glob({ base: "./src/content/projects", pattern: "*.json" }),
    schema: projectSchema,
  }),
};
