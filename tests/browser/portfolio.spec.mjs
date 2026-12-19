import { expect, test } from "@playwright/test";
import profile from "../../src/content/profile.json" with { type: "json" };

test.beforeEach(async ({ page, baseURL }) => {
  // The static site's critical paths should work even with third-party CDNs blocked.
  await page.route("**/*", (route) =>
    route
      .request()
      .url()
      .startsWith(baseURL + "/")
      ? route.continue()
      : route.abort(),
  );
});

test("published pages link to available local pages and assets", async ({
  page,
  baseURL,
  isMobile,
}) => {
  test.skip(isMobile, "The desktop run checks the same production files.");

  const pages = new Set(["/", "/about.html", "/projects.html", "/photos.html"]);
  const assets = new Set();
  for (const path of pages) {
    const response = await page.goto(path);
    expect(response?.ok(), path).toBe(true);
    const destinations = await page
      .locator("a[href], link[href], img[src], script[src]")
      .evaluateAll((elements) =>
        elements.map((element) => element.href || element.src),
      );

    for (const destination of destinations) {
      if (!destination.startsWith(baseURL + "/")) continue;
      const { pathname, search } = new URL(destination);
      const target = pathname + search;
      if (pathname === "/" || pathname.endsWith(".html")) {
        pages.add(target);
      } else {
        assets.add(target);
      }
    }
  }

  for (const path of assets) {
    const response = await page.request.head(path);
    expect(response.ok(), path).toBe(true);
  }
});

test("the theme follows the system and a selection persists across pages", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Dark theme" });
  const root = page.locator("html");
  const body = page.locator("body");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  const light = await body.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );

  await toggle.click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(body).not.toHaveCSS("background-color", light);

  await page.goto("/projects.html");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(body).toHaveCSS("background-color", light);
});

test("résumé visibility controls links and the public route", async ({
  page,
}) => {
  await page.goto("/about.html");
  await expect(page.locator('a[href="/resume.html"]')).toHaveCount(
    profile.showResume ? 3 : 0,
  );
  for (const path of ["/resume", "/resume.html"]) {
    const response = await page.request.get(path);
    expect(response.status()).toBe(profile.showResume ? 200 : 404);
  }
});

test("navigation reaches the projects archive without horizontal overflow", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const intro = page.getByRole("region", { name: /Hi, I’m/ });
  await expect(
    intro.getByText("DevOps & Site Reliability Engineering"),
  ).toBeVisible();
  await expect(page.locator('a[href="/resume.html"]')).toHaveCount(
    profile.showResume ? 3 : 0,
  );
  await expect(
    page.getByRole("link", { name: "View all projects" }),
  ).toHaveAttribute("href", "/projects.html");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
  await expect(intro.locator(".home-role")).toHaveText(
    "Technology Associate at Morgan Stanley",
  );
  const menu = page.getByRole("button", { name: "Toggle navigation menu" });
  if (isMobile) {
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await menu.tap();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
  }
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Projects" })
    .click();
  await expect(page).toHaveURL(/\/projects\.html$/);
  await expect(
    page.locator('.header a[href="/projects.html"]'),
  ).toHaveAttribute("aria-current", "page");
  if (!isMobile) {
    await expect(page.locator('.header a[href="/projects.html"]')).toHaveCSS(
      "text-decoration-line",
      "underline",
    );
  }
  const footer = page.getByRole("navigation", { name: "Footer navigation" });
  await expect(footer.getByRole("link", { name: "Photos" })).toHaveAttribute(
    "href",
    "/photos.html",
  );
  await expect(footer.getByRole("link", { name: "Contact" })).toHaveAttribute(
    "href",
    /^mailto:/,
  );

  await expect(page.locator(".project-card").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
});

test("project tiles align on wide screens and stack on phones", async ({
  page,
  isMobile,
}) => {
  for (const path of ["/", "/projects.html"]) {
    await page.goto(path);
    const cards = page.locator(".project-card");
    await expect(cards.first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const dimensions = await cards.evaluateAll((tiles) =>
      tiles.map((tile) => {
        const { x, y, width, height } = tile.getBoundingClientRect();
        const media = tile
          .querySelector(".project-card-media")
          .getBoundingClientRect();
        const actions = tile
          .querySelector(".project-actions")
          .getBoundingClientRect();
        return {
          x,
          y,
          width,
          height,
          frameHeight: media.height,
          actionsBottom: actions.bottom - y,
        };
      }),
    );
    const [first, second] = dimensions;
    expect(second).toBeDefined();
    for (const tile of dimensions) {
      expect(tile.width).toBeCloseTo(first.width, 0);
      expect(tile.frameHeight).toBeCloseTo(first.frameHeight, 0);
      if (!isMobile) {
        expect(tile.height).toBeCloseTo(first.height, 0);
        expect(tile.actionsBottom).toBeCloseTo(first.actionsBottom, 0);
      }
    }
    if (isMobile) {
      expect(second.x).toBeCloseTo(first.x, 0);
      expect(second.y).toBeGreaterThan(first.y + first.height);
    } else {
      expect(second.y).toBeCloseTo(first.y, 0);
      expect(second.x).toBeGreaterThan(first.x + first.width);
    }
  }
});

test("each project case study link resolves", async ({ page, request }) => {
  await page.goto("/projects.html");
  const links = page.getByRole("link", { name: "Read case study" });
  const paths = await links.evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute("href")),
  );
  expect(paths.length).toBeGreaterThan(0);
  for (const path of paths) {
    expect((await request.get(path)).ok(), path).toBeTruthy();
  }
  await links.first().click();
  await expect(page.locator("article h1")).toBeVisible();
  await page.getByRole("link", { name: "All projects" }).click();
  await expect(page).toHaveURL(/\/projects\.html$/);
});

test("the photo gallery opens an image and returns focus on close", async ({
  page,
  isMobile,
}) => {
  await page.goto("/photos.html");
  const tile = page
    .getByRole("link", { name: /^Open photo(?: set)?:/ })
    .first();
  if (!(await tile.count())) {
    await expect(
      page.getByText("No photographs have been published here yet."),
    ).toBeVisible();
    return;
  }

  await tile.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.getByRole("img").evaluate((image) => image.naturalWidth))
    .toBeGreaterThan(0);
  if (isMobile) {
    await dialog.getByRole("button", { name: "Close photo" }).tap();
  } else {
    await page.keyboard.press("Escape");
  }
  await expect(dialog).toBeHidden();
  await expect(tile).toBeFocused();
});

test("About keeps career progression visible and earlier records expandable", async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/about.html");

  const career = page.getByRole("region", { name: "Career timeline" });
  const company = career.locator("#experience-container article").first();
  await expect(
    company.getByRole("heading", { name: "Technology Associate" }),
  ).toBeVisible();
  await expect(
    company.getByRole("heading", { name: "SRE Consultant" }),
  ).toBeVisible();

  const earlierWork = career.getByText("Earlier experience", { exact: false });
  await expect(
    career.getByRole("heading", { name: /Wiley Edge/ }),
  ).toBeHidden();
  await earlierWork.click();
  await expect(
    career.getByRole("heading", { name: /Wiley Edge/ }),
  ).toBeVisible();

  await company.getByText("Role details").click();
  await expect(company.getByText(/TCM Review Companion/)).toBeVisible();

  const education = page.getByRole("region", {
    name: "Education",
    exact: true,
  });
  await education
    .getByText("Education details", { exact: true })
    .first()
    .click();
  await expect(
    education.getByRole("heading", { name: "Relevant coursework" }).first(),
  ).toBeVisible();
  await education.getByText("Earlier education", { exact: false }).click();
  await expect(education.getByText(/Government Polytechnic/)).toBeVisible();

  const stack = page.getByRole("region", { name: "Tech stack" });
  const observability = stack.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Observability & reliability" }),
  });
  await expect(
    observability.getByText("OpenTelemetry", { exact: true }),
  ).toBeVisible();
  await expect(
    observability.getByText("PagerDuty", { exact: true }),
  ).toBeHidden();
  await observability.getByText("More technologies", { exact: false }).click();
  await expect(
    observability.getByText("PagerDuty", { exact: true }),
  ).toBeVisible();
  await expect(
    observability.getByRole("link", { name: "Explore distributed tracing" }),
  ).toHaveAttribute("href", "/projects/eks-observability.html");

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
});

test("the portrait follows a mouse and respects reduced motion", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const frame = page.locator(".home-portrait");
  const image = frame.getByRole("img");
  if (isMobile) {
    await frame.tap();
    await expect(image).toHaveCSS("transform", "none");
    return;
  }

  const bounds = await frame.boundingBox();
  await page.mouse.move(
    bounds.x + bounds.width * 0.75,
    bounds.y + bounds.height * 0.65,
  );
  await expect
    .poll(() =>
      frame.evaluate((el) =>
        parseFloat(el.style.getPropertyValue("--portrait-x")),
      ),
    )
    .toBeGreaterThan(0);
  await expect(image).toHaveCSS("transform", /^matrix3d\(/);
  await expect(frame).toHaveCSS("--portrait-lift", "22px");
  await page.mouse.move(1, 1);
  await expect(frame).toHaveCSS("--portrait-x", "");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.move(
    bounds.x + bounds.width * 0.75,
    bounds.y + bounds.height * 0.65,
  );
  await expect(image).toHaveCSS("transform", "none");
});

test("project search filters by project and tool and can be cleared", async ({
  page,
}) => {
  await page.goto("/projects.html");
  const search = page.getByRole("searchbox", { name: "Search projects" });
  const cards = page.locator(".project-card:visible");
  const total = await cards.count();

  await search.fill("  KuBerNetEs Terraform  ");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Full-Stack Observability");
  await expect(page.getByRole("status")).toHaveText(`1 of ${total} projects`);

  await search.fill("sudoku");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Sudoku Solver");

  await search.fill("out-of-catalog-tool");
  await expect(cards).toHaveCount(0);
  await expect(
    page.getByText("No projects match your search.", { exact: false }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
  await expect(cards).toHaveCount(total);
});

test("a photo set supports arrows, buttons, and touch swipes", async ({
  page,
  isMobile,
}) => {
  await page.goto("/photos.html");
  const tile = page.getByRole("link", { name: /^Open photo set:/ }).first();
  test.skip(
    !(await tile.count()),
    "This build contains only single-photo posts",
  );
  await tile.click();
  const dialog = page.getByRole("dialog");
  const image = dialog.getByRole("img");
  const counter = dialog.locator("[data-photo-position]");
  await expect(counter).toHaveText(/^Photo 1 of /);
  const firstImage = await image.getAttribute("src");

  if (isMobile) {
    const view = dialog.locator("[data-photo-view]");
    const bounds = await view.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const start = {
      x: bounds.x + bounds.width * 0.75,
      y: bounds.y + bounds.height / 2,
    };
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [start],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...start, x: bounds.x + bounds.width * 0.25 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } else {
    await page.keyboard.press("ArrowRight");
  }

  await expect(counter).toHaveText(/^Photo 2 of /);
  await expect(image).not.toHaveAttribute("src", firstImage);
  await expect
    .poll(() => image.evaluate((element) => element.naturalWidth))
    .toBeGreaterThan(0);
  await dialog.getByRole("button", { name: "Previous photo" }).click();
  await expect(counter).toHaveText(/^Photo 1 of /);
  await expect(image).toHaveAttribute("src", firstImage);
});
