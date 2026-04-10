import { supabase } from "@/integrations/supabase/client";
import type { JobListing, MarketAnalysis, RoleJobListingsResponse } from "@/types/jobMarket";

const ANALYSIS_CACHE_PREFIX = "trailblazer-market-analysis";
const ANALYSIS_CACHE_TTL = 1000 * 60 * 60 * 12;

const memoryCache = new Map<string, { expiresAt: number; data: MarketAnalysis }>();
const inFlightRequests = new Map<string, Promise<MarketAnalysis>>();

function normalizeKey(value: string) {
  return value.trim().toLowerCase();
}

function getCacheStorageKey(location: string) {
  return `${ANALYSIS_CACHE_PREFIX}:${normalizeKey(location)}`;
}

function isBrowser() {
  return typeof window !== "undefined";
}

function sanitizeListings(listings: JobListing[] = []) {
  const seen = new Set<string>();

  return listings
    .filter((listing) => listing?.title || listing?.url)
    .filter((listing) => {
      const key = normalizeKey(listing.url || `${listing.title}-${listing.company}`);
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .map((listing) => ({
      ...listing,
      company: listing.company || "Company not listed",
      domain: listing.domain || "General",
      location: listing.location || "Location not listed",
      mode: listing.mode || "Not specified",
      salary: listing.salary || "Not listed",
      snippet: listing.snippet || "",
      url: listing.url || "",
    }));
}

function sanitizeAnalysis(result: MarketAnalysis): MarketAnalysis {
  return {
    ...result,
    location: result.location || "Unknown location",
    totalJobs: Number(result.totalJobs || 0),
    avgSalary: result.avgSalary || "Not enough salary data",
    topDomain: result.topDomain || "General",
    topMode: result.topMode || "Not specified",
    topLanguage: result.topLanguage || "Not specified",
    domains: [...(result.domains || [])].sort((a, b) => b.count - a.count),
    skills: [...(result.skills || [])].sort((a, b) => b.count - a.count),
    languages: [...(result.languages || [])].sort((a, b) => b.count - a.count),
    modes: [...(result.modes || [])].sort((a, b) => b.count - a.count),
    salaries: [...(result.salaries || [])].sort((a, b) => b.avg - a.avg),
    listings: sanitizeListings(result.listings || []),
    insights: result.insights || "Not enough data was available to generate detailed insights yet.",
    trends: result.trends,
    radar: result.radar,
  };
}

function readCachedAnalysis(location: string) {
  const cacheKey = normalizeKey(location);
  const cached = memoryCache.get(cacheKey);
  const now = Date.now();

  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  if (!isBrowser()) {
    return null;
  }

  try {
    const stored = window.sessionStorage.getItem(getCacheStorageKey(location));
    if (!stored) {
      return null;
    }

    const parsed = JSON.parse(stored) as { expiresAt: number; data: MarketAnalysis };
    if (!parsed?.data || parsed.expiresAt <= now) {
      window.sessionStorage.removeItem(getCacheStorageKey(location));
      return null;
    }

    memoryCache.set(cacheKey, parsed);
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCachedAnalysis(location: string, data: MarketAnalysis) {
  const entry = { expiresAt: Date.now() + ANALYSIS_CACHE_TTL, data };
  const cacheKey = normalizeKey(location);

  memoryCache.set(cacheKey, entry);

  if (!isBrowser()) {
    return;
  }

  try {
    window.sessionStorage.setItem(getCacheStorageKey(location), JSON.stringify(entry));
  } catch {
    // Ignore storage issues and rely on in-memory cache.
  }
}

export async function analyzeJobMarket(location: string): Promise<MarketAnalysis> {
  const trimmedLocation = location.trim();
  const cacheKey = normalizeKey(trimmedLocation);
  const cached = readCachedAnalysis(trimmedLocation);

  if (cached) {
    return cached;
  }

  const pending = inFlightRequests.get(cacheKey);
  if (pending) {
    return pending;
  }

  const request = (async () => {
    const { data: scrapeData, error: scrapeError } = await supabase.functions.invoke("firecrawl-jobs", {
      body: { location: trimmedLocation, mode: "analysis" },
    });

    if (scrapeError) {
      throw new Error(scrapeError.message || "Failed to scrape job data");
    }

    if (!scrapeData?.success || !Array.isArray(scrapeData?.data) || scrapeData.data.length === 0) {
      throw new Error(scrapeData?.error || "No job data found");
    }

    const { data: analysisData, error: analysisError } = await supabase.functions.invoke("analyze-jobs", {
      body: { location: trimmedLocation, rawData: scrapeData.data },
    });

    if (analysisError) {
      throw new Error(analysisError.message || "Failed to analyze job data");
    }

    const result = sanitizeAnalysis(analysisData as MarketAnalysis);
    writeCachedAnalysis(trimmedLocation, result);
    return result;
  })().finally(() => {
    inFlightRequests.delete(cacheKey);
  });

  inFlightRequests.set(cacheKey, request);
  return request;
}

export async function fetchRoleJobListings(
  location: string,
  jobRole: string,
  page = 0,
  limit = 6
): Promise<RoleJobListingsResponse> {
  const { data, error } = await supabase.functions.invoke("firecrawl-jobs", {
    body: {
      location: location.trim(),
      jobRole: jobRole.trim(),
      page,
      limit,
      mode: "role-listings",
    },
  });

  if (error) {
    throw new Error(error.message || "Failed to load job listings");
  }

  if (!data?.success) {
    throw new Error(data?.error || "Failed to load job listings");
  }

  return {
    listings: sanitizeListings(data.listings || []),
    hasMore: Boolean(data.hasMore),
    page: Number(data.page || page),
  };
}
