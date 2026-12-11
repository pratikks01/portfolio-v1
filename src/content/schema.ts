import { statSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "astro/zod";
import { safeUrl } from "../lib/content.ts";

const text = z.string().min(1);
const textList = z.array(text);
const link = text.refine((value) => {
  try {
    safeUrl(value);
    return true;
  } catch {
    return false;
  }
}, "Expected a site-root path, HTTPS URL, or mailto link");
const asset = text
  .regex(/^\/assets\/(?:[\w.-]+\/)*[\w.-]+$/, "Expected a path under /assets/")
  .refine(
    (value) => {
      const parts = value.split("/");
      return (
        !parts.some((part) => part === "." || part === "..") &&
        (statSync(resolve("public", "." + value), {
          throwIfNoEntry: false,
        })?.isFile() ??
          false)
      );
    },
    { error: (issue) => `Public asset does not exist: ${issue.input}` },
  );

const month = z.number().int().min(1).max(12);
const year = z.number().int().min(1900).max(9999);
const order = z.number().int().nonnegative();
const slug = text.regex(
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  "Use a lowercase URL slug",
);

const roleFields = z.object({
  position: text,
  startMonth: month,
  startYear: year,
  endMonth: month.nullish(),
  endYear: year.nullish(),
});

function validateRoleDates(
  entry: z.infer<typeof roleFields>,
  context: z.RefinementCtx,
) {
  if ((entry.endMonth == null) !== (entry.endYear == null)) {
    context.addIssue({
      code: "custom",
      path: ["endMonth"],
      message: "Provide both end month and end year, or leave both empty",
    });
  } else if (
    entry.endMonth != null &&
    entry.endYear != null &&
    entry.endYear * 12 + entry.endMonth <
      entry.startYear * 12 + entry.startMonth
  ) {
    context.addIssue({
      code: "custom",
      path: ["endMonth"],
      message: "End date precedes start date",
    });
  }
}

const roleSchema = roleFields
  .extend({
    employmentType: text.optional(),
    recognition: text.optional(),
  })
  .superRefine(validateRoleDates);

export const experienceSchema = roleFields
  .extend({
    company: text,
    companyUrl: link.or(z.literal("")).optional(),
    highlight: text.optional(),
    location: text,
    locationType: text,
    details: textList,
    roles: z.array(roleSchema).min(1).optional(),
  })
  .superRefine(validateRoleDates);

const education = z.object({
  institution: text,
  degree: text,
  startDate: text,
  endDate: text,
  cgpa: text,
  details: z.object({
    achievements: textList.optional(),
    coursework: textList.optional(),
  }),
});

export const projectSchema = z.object({
  order,
  id: text,
  title: text,
  image: asset,
  thumbnail: asset.optional(),
  description: text,
  skills: textList,
  links: z.object({ demo: link.optional(), github: link.optional() }),
  showOnHome: z.boolean(),
  caseStudy: z
    .object({
      slug,
      title: text,
      summary: text,
      imageAlt: text,
      imageCaption: text,
      socialImage: asset,
      socialImageAlt: text,
      sections: z.array(z.object({ title: text, paragraphs: textList })),
      sources: z.array(z.object({ label: text, url: link })),
    })
    .optional(),
});

export const siteSchema = z.object({
  profile: z.object({
    name: text,
    focus: text,
    bio: text,
    location: text,
    email: z.email(),
    showResume: z.boolean().default(false),
    resumeLink: link,
    profileImage: asset,
    workStartMonth: month,
    workStartYear: year,
    gapMonths: order,
    role: text,
    shortRole: text,
    employer: text,
    employerUrl: link,
    hobbies: textList,
    languages: textList,
    photographyUrl: link,
    githubUrl: link,
    about: textList,
  }),
  socials: z.array(
    z.object({ name: text, label: text, url: link, icon: text }),
  ),
  experience: z.array(experienceSchema),
  education: z.array(education),
  skillGroups: z.array(
    z.object({
      title: text,
      description: text,
      tools: z.array(z.object({ name: text, icon: asset.optional() })).min(1),
      project: z.object({ label: text, href: link }).optional(),
    }),
  ),
});

const resumeItem = z.object({ location: text, date: text });
export const resumeSchema = z.object({
  personal: z.object({
    name: text,
    email: z.email(),
    linkedIn: text,
    linkedInUrl: link,
    website: text,
    websiteUrl: link,
    pdfLink: link,
  }),
  summary: text,
  experience: z.array(
    resumeItem.extend({ company: text, title: text, bullets: textList }),
  ),
  projects: z.array(
    z.object({ name: text, technologies: text, bullets: textList }),
  ),
  education: z.array(resumeItem.extend({ institution: text, degree: text })),
  skills: z.array(z.object({ category: text, items: text })),
});

export function validateProjects(projects: z.infer<typeof projectSchema>[]) {
  const ids = new Set<string>();
  const slugs = new Set<string>();
  for (const { id, caseStudy } of projects) {
    if (ids.has(id)) throw new Error(`Duplicate project ID: ${id}`);
    ids.add(id);
    if (caseStudy) {
      if (slugs.has(caseStudy.slug))
        throw new Error(`Duplicate case study slug: ${caseStudy.slug}`);
      slugs.add(caseStudy.slug);
    }
  }
}
