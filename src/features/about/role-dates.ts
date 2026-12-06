import type { Experience } from "../../content/site";

const monthYear = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function roleDates({
  startMonth,
  startYear,
  endMonth,
  endYear,
}: Pick<Experience, "startMonth" | "startYear" | "endMonth" | "endYear">) {
  const start = monthYear.format(Date.UTC(startYear, startMonth - 1));
  const end =
    endMonth && endYear
      ? monthYear.format(Date.UTC(endYear, endMonth - 1))
      : "Present";
  return `${start} – ${end}`;
}
