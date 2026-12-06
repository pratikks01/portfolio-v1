// Portfolio links may point to a local page, an HTTPS site, or an email address.
export function safeUrl(value: string): string {
  if (
    value.startsWith("/") &&
    !/^\/[/\\]/.test(value) &&
    !/[\s\\]/.test(value)
  ) {
    return value;
  }

  const url = new URL(value);
  if (url.protocol === "https:" || url.protocol === "mailto:") return url.href;

  throw new Error("Content URLs must use a local path, HTTPS, or mailto.");
}

export function formatDuration(
  startMonth: number,
  startYear: number,
  endMonth: number,
  endYear: number,
  gapMonths = 0,
): string {
  const total = Math.max(
    0,
    (endYear - startYear) * 12 + endMonth - startMonth - gapMonths,
  );
  const years = Math.floor(total / 12);
  const months = total % 12;
  return (
    [
      years ? `${years} year${years === 1 ? "" : "s"}` : "",
      months ? `${months} month${months === 1 ? "" : "s"}` : "",
    ]
      .filter(Boolean)
      .join(" and ") || "0 months"
  );
}

export function caseStudyPath(slug: string): string {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`Invalid case study slug: ${slug}`);
  }
  return `/projects/${slug}.html`;
}
