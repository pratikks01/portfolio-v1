import { getCollection, type CollectionEntry } from "astro:content";
import { validateProjects } from "../../content/schema";

export type Project = CollectionEntry<"projects">["data"];

export async function getProjects() {
  const projects = (await getCollection("projects")).map(({ data }) => data);
  validateProjects(projects);
  return projects.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}
