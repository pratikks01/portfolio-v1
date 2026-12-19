# Pratik Shastrakar’s Portfolio

A static portfolio built with Astro, TypeScript, and the original CSS and artwork. [View the portfolio](https://pratikshastrakar.netlify.app/).

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Astro. Run `npm run verify` to check formatting, Astro and TypeScript, unit tests, and the production build. Use `npm run format` to apply formatting. To run the desktop and mobile smoke tests against that build, install Chromium once with `npx playwright install chromium`, then run `npm run test:browser`.

## Repository structure

| Path                                 | Responsibility                                                                                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `src/pages/`                         | Static routes and page composition                                                                 |
| `src/features/`                      | Project cards and queries, About and résumé components, and the photo gallery and image processing |
| `src/content/`                       | Editable data and its build-time validation schemas                                                |
| `src/content.config.ts`              | Astro project collection registration                                                              |
| `src/components/` and `src/layouts/` | Shared UI and the site shell                                                                       |
| `src/styles/`                        | Global and page styles emitted by the build                                                        |
| `src/photos/`                        | Original gallery photos and optional caption files                                                 |
| `public/`                            | Site assets and hosting files copied into the build                                                |
| `tests/`                             | Unit tests and desktop and mobile browser smoke tests                                              |

Routes compose feature components. Content validation runs on the build side, and photo processing generates metadata-stripped WebP derivatives. The public photo gallery loads the generated files.

## Update content

| To edit                                    | Where                                                |
| ------------------------------------------ | ---------------------------------------------------- |
| Bio, headline, contact email, and portrait | `src/content/profile.json`                           |
| Companies, roles, and accomplishments      | `src/content/experience.json`                        |
| Degrees, coursework, and awards            | `src/content/education.json`                         |
| Tech stack groups and tool icons           | `src/content/skills.json`                            |
| Social links                               | `src/content/socials.json`                           |
| Projects and their case studies            | One JSON file per project in `src/content/projects/` |
| Résumé content and PDF link                | `src/content/resume.json`                            |

Add a project by copying an existing entry and giving it a unique `id`. Projects display in ascending `order`. Set `showOnHome` to `true` to feature a project. Put thumbnails in `public/assets/images/projects/` and reference them with paths such as `/assets/images/projects/example.png`. The first four entries in `socials` appear on the home page and in the footer.

A project with a `caseStudy` entry gets a page at `/projects/<slug>.html` and a link on its card. Use a unique lowercase slug and keep it stable when editing a published case study. Social preview images live in `public/assets/images/social/`.

To add a company, copy a company entry in `experience.json`. For a promotion or role change at the same company, add a role to that company’s `roles` array. Use `highlight` for an outcome that should stay visible. Use month numbers from 1 to 12 and set both end-date fields to `null` for an ongoing role. Work and education details and résumé summaries and bullets support `<strong>…</strong>` for emphasis. Use site-root paths, HTTPS links, or `mailto:` links in content.

Each group in `skills.json` shows its first four tools up front. Add related tools to the end of a group to place them under **More technologies**. Tool icons and case study links are optional. Additional brand icons come from [Simple Icons](https://github.com/simple-icons/simple-icons/tree/16.40.0) and are stored locally under `public/assets/images/icons/`.

Set `showResume` in `src/content/profile.json` to `true` to publish the résumé page and restore its links.

## Add photographs

### Use the local import command

1. Save your caption in a UTF-8 text file. Keep the original photos and the text file wherever you normally store them.
2. From the repository root, run `npm ci` once to install dependencies. For each new post, run the command below with your own title, caption file, and photo paths.

```sh
npm run photos:add -- flamingos-at-seawoods \
  --title "Flamingos at Seawoods" \
  --caption "$HOME/Pictures/Flamingos/caption.txt" \
  "$HOME/Pictures/Flamingos/cover.jpg" \
  "$HOME/Pictures/Flamingos/in-flight.jpg"
```

Pass the photos in the order you want them displayed. The first becomes the cover. Pass one photo for a single-image post. The command uses the current time as the posting date. To backdate the post, add `--posted-at 2026-06-06T09:30:26Z` after the title or caption option.

The command creates `src/photos/flamingos-at-seawoods/` with numbered WebP images and a `post.json` file. It resizes images to at most 1,920 px on the longest side and carries over the capture date, camera, lens, and exposure information when present. Location metadata and camera or lens serial numbers are removed. To edit the title, caption, or posting date later, open that folder’s `post.json`. To reorder the carousel, rename the numbered files.

3. Run `npm run build && npm run preview` and open `/photos.html` on the local preview URL. Once the post looks right, commit its folder on a branch and open a pull request into `main`. The site publishes the gallery after the PR is merged.

### Create the folder by hand

Each folder directly inside `src/photos/` is one gallery post. Name it for the set, such as `flamingos-at-seawoods`. Put JPEG, PNG, WebP, or AVIF images inside and number them in the order you want. The first image becomes the cover. An optional UTF-8 `caption.txt` inside the folder applies to the whole set.

```text
src/photos/
  flamingos-at-seawoods/
    01.jpg
    02.jpg
    03.jpg
    caption.txt
  kingfisher.jpg
  kingfisher.jpg.txt
```

Images directly in `src/photos/` still appear as single-photo posts. To add a caption there, use a sidecar named after the full filename plus `.txt`. A single photo without a sidecar uses its embedded EXIF description when present.

To set a title and posting date by hand, put this `post.json` in the same folder as your numbered photos. It supplies the caption when present.

```json
{
  "title": "Flamingos at Seawoods",
  "caption": "Thousands of flamingos gather in the wetlands.\n\n#birdphotography",
  "publishedAt": "2026-06-06T09:30:26Z"
}
```

Imported Instagram posts live in `src/photos/instagram-<shortcode>/`, with numbered WebP images and a `post.json` file containing `title`, `caption`, and `publishedAt`. Use a UTC timestamp such as `2026-06-06T09:30:26Z`. The post date is displayed as **Posted** and takes priority when sorting. For other sets, the gallery sorts by the most recent capture date, and undated sets follow alphabetically.

The lightbox reads each image’s capture date, camera, lens, focal length, aperture, shutter speed, and ISO when present. Instagram images may lack those fields. The build publishes metadata-stripped WebP copies, and any original you commit to a public Git repository is visible there. Rebuild and redeploy after editing the folder.

## Build and deploy

Run `npm run verify` to generate and check `dist/`, then `npm run preview` to view it locally.

- **Pull requests** run formatting, type checks, unit tests, a production build, and desktop and mobile Chromium tests. A failed browser test can leave a diagnostic trace in the Actions run.
- **GitHub Pages** publishes the verified build on pushes to `main`. To rebuild and publish the current `main`, open the **Portfolio CI/CD** workflow in Actions and choose **Run workflow** on that branch. In **Settings → Pages**, the source must be **GitHub Actions**.
- **Docker / GHCR** packages that same build output with nginx. The workflow checks the homepage content, clean URLs, gallery route, and custom 404 before pushing the `main` and `sha-<commit>` tags. For local development, `docker compose up --build` builds and serves the site on port 8080.
- **External links** are checked in a separate advisory job, so a third-party timeout or rate limit does not delay a release. Dependabot checks GitHub Actions, npm dependencies, and Docker base images weekly.
- **Netlify** builds with `npm run build` and publishes `dist/`. Check the deploy log and verify the project links and photo gallery on the deploy preview before promoting it.
