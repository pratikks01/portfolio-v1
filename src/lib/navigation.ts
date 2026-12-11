import { profile } from "../content/site";
import { safeUrl } from "./content";

export const siteDomain = "pratikshastrakar.in";
export const siteUrl = `https://www.${siteDomain}/`;

export const sitePages = [
  { label: "About", href: "/about.html" },
  { label: "Projects", href: "/projects.html" },
  { label: "Photos", href: "/photos.html" },
  ...(profile.showResume
    ? [{ label: "Resume", href: safeUrl(profile.resumeLink) }]
    : []),
];

export function currentPage(pathname: string, href: string) {
  const tidy = (path: string) => path.replace(/\.html$/, "").replace(/\/$/, "");
  const route = tidy(pathname);
  const page = tidy(href);
  if (route === page) return "page";
  if (page === "/projects" && route.startsWith("/projects/")) return "location";
}
