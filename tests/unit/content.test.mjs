import assert from "node:assert/strict";
import test from "node:test";
import {
  experienceSchema,
  projectSchema,
  validateProjects,
} from "../../src/content/schema.ts";

const project = {
  order: 0,
  id: "example",
  title: "Example project",
  image: "/assets/images/ps.png",
  description: "Example description",
  skills: [],
  links: {},
  showOnHome: true,
  caseStudy: {
    slug: "example-study",
    title: "Example case study",
    summary: "Example summary",
    imageAlt: "Example alt text",
    imageCaption: "Example caption",
    socialImage: "/assets/images/ps.png",
    socialImageAlt: "Example sharing image",
    sections: [],
    sources: [],
  },
};

test("project validation rejects missing assets, unsafe links, and malformed slugs", () => {
  const result = projectSchema.safeParse({
    ...project,
    image: "/assets/images/missing-test-image.png",
    links: { github: "javascript:alert(1)" },
    caseStudy: { ...project.caseStudy, slug: "Invalid/Slug" },
  });
  assert.equal(result.success, false);
  assert.deepEqual(
    result.error.issues.map(({ path }) => path.join(".")),
    ["image", "links.github", "caseStudy.slug"],
  );
  assert.match(result.error.issues[0].message, /missing-test-image\.png/);
});

test("project collections reject duplicate IDs and case-study slugs", () => {
  const entry = projectSchema.parse(project);
  assert.throws(() => validateProjects([entry, entry]), /Duplicate project ID/);
  assert.throws(
    () => validateProjects([entry, { ...entry, id: "other-id" }]),
    /Duplicate case study slug/,
  );
});

test("work dates reject out-of-range months, partial end dates, and reversed ranges", () => {
  const valid = experienceSchema.parse({
    company: "Example",
    position: "Engineer",
    location: "Mumbai",
    locationType: "On-site",
    startMonth: 1,
    startYear: 2024,
    details: [],
  });
  for (const changes of [
    { startMonth: 13 },
    { endMonth: 6, endYear: null },
    { endMonth: 1, endYear: 1900 },
  ]) {
    assert.equal(
      experienceSchema.safeParse({ ...valid, ...changes }).success,
      false,
    );
  }
});
