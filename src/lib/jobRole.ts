import type { JobListing, MarketAnalysis, SalaryData } from "@/types/jobMarket";

const DEFAULT_ROLE_OPTIONS = [
  "Software Engineer",
  "Data Scientist",
  "Product Manager",
  "UX Designer",
  "Marketing Specialist",
  "Financial Analyst",
  "Operations Manager",
  "Sales Representative",
];

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function getRoleTokens(role: string) {
  return normalize(role)
    .split(" ")
    .filter((token) => token.length > 2);
}

export function getRoleOptions(analysis: MarketAnalysis | undefined, onboardingRole?: string) {
  const roles = new Set<string>();

  if (onboardingRole?.trim()) {
    roles.add(onboardingRole.trim());
  }

  (analysis?.salaries || []).forEach((salary) => {
    if (salary.role?.trim()) {
      roles.add(salary.role.trim());
    }
  });

  (analysis?.listings || []).forEach((listing) => {
    if (listing.title?.trim()) {
      roles.add(listing.title.trim());
    }
  });

  DEFAULT_ROLE_OPTIONS.forEach((role) => roles.add(role));

  return Array.from(roles).slice(0, 14);
}

export function scoreListingForRole(listing: JobListing, jobRole: string) {
  if (!jobRole.trim()) {
    return 0;
  }

  const haystack = normalize(
    [listing.title, listing.company, listing.domain, listing.mode, listing.snippet].filter(Boolean).join(" ")
  );
  const target = normalize(jobRole);

  if (haystack.includes(target)) {
    return 100;
  }

  return getRoleTokens(jobRole).reduce((score, token) => {
    return haystack.includes(token) ? score + 18 : score;
  }, 0);
}

export function filterRelevantListings(listings: JobListing[], jobRole: string) {
  return [...listings]
    .map((listing) => ({ listing, score: scoreListingForRole(listing, jobRole) }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .map(({ listing }) => listing);
}

export function findBestSalaryMatch(salaries: SalaryData[], jobRole: string) {
  if (!jobRole.trim()) {
    return null;
  }

  const target = normalize(jobRole);
  const targetTokens = getRoleTokens(jobRole);

  const scored = salaries
    .map((salary) => {
      const label = normalize(salary.role);
      if (label === target) {
        return { salary, score: 100 };
      }

      const score = targetTokens.reduce((sum, token) => {
        return label.includes(token) ? sum + 20 : sum;
      }, 0);

      return { salary, score };
    })
    .sort((left, right) => right.score - left.score);

  return scored[0]?.score > 0 ? scored[0].salary : null;
}

export function buildPersonalizedInsights(
  analysis: MarketAnalysis,
  jobRole: string,
  goals: string[] = [],
  salaryMatch: SalaryData | null,
  roleListingsCount: number
) {
  const goalsSummary = goals.length > 0 ? goals.join(", ") : "career growth";
  const salaryLine = salaryMatch
    ? `Comparable ${salaryMatch.role} roles are averaging around $${salaryMatch.avg.toLocaleString()} a year in this market.`
    : `Salary data for ${jobRole} is still limited, so the broader market average is the safer benchmark here.`;
  const listingLine =
    roleListingsCount > 0
      ? `I found ${roleListingsCount} role-matched openings around ${analysis.location}, with ${analysis.topMode.toLowerCase()} work showing up most often.`
      : `There are fewer directly matched openings right now, so widening the title keywords slightly may surface more options.`;

  return `${analysis.location} looks strongest for ${jobRole} candidates in ${analysis.topDomain.toLowerCase()}-leaning roles. ${salaryLine} ${listingLine} Given your goals around ${goalsSummary}, prioritize postings that mention ${analysis.skills.slice(0, 3).map((skill) => skill.name).join(", ")}.`;
}
