import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart3,
  Search,
  LogOut,
  Briefcase,
  DollarSign,
  Globe,
  Users,
  TrendingUp,
  ExternalLink,
  Loader2,
  Sparkles,
  MapPin,
  ChevronRight,
  Plus,
  Target,
  Bookmark,
  BookOpen,
  X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { analyzeJobMarket, fetchRoleJobListings } from "@/lib/api/analyze";
import { buildPersonalizedInsights, filterRelevantListings, findBestSalaryMatch } from "@/lib/jobRole";
import type { JobListing, MarketAnalysis } from "@/types/jobMarket";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell, Legend } from "recharts";

const COLORS = [
  "hsl(262, 83%, 65%)",
  "hsl(221, 83%, 60%)",
  "hsl(190, 90%, 55%)",
  "hsl(142, 60%, 50%)",
  "hsl(45, 90%, 55%)",
  "hsl(320, 70%, 65%)",
];

const POPULAR_HUBS = [
  { name: "San Francisco, CA", desc: "Global tech capital with dense startup hiring" },
  { name: "New York, NY", desc: "Strong for product, fintech, and commercial roles" },
  { name: "London, UK", desc: "Broad hiring across finance and enterprise technology" },
  { name: "Bangalore, India", desc: "Fast-moving for engineering and analytics jobs" },
  { name: "Berlin, Germany", desc: "Startup-heavy market with design and product demand" },
  { name: "Austin, TX", desc: "Balanced mix of scale-ups and larger employers" },
];

const ALL_LOCATIONS = [
  "San Francisco, CA", "San Jose, CA", "Seattle, WA", "New York, NY", "London, UK", "Bangalore, India",
  "Berlin, Germany", "Austin, TX", "Toronto, Canada", "Singapore", "Tokyo, Japan", "Sydney, Australia",
  "Boston, MA", "Los Angeles, CA", "Chicago, IL", "Amsterdam, Netherlands",
];

const PAGE_IDEAS = [
  { title: "Skill Gap Planner", description: "Compare your current profile with the most in-demand skills for a target role and city.", icon: Target },
  { title: "Saved Comparisons", description: "Keep shortlisted locations and revisit them later without repeating the full analysis flow.", icon: Bookmark },
  { title: "Salary vs Cost of Living", description: "Convert salary ranges into realistic city-to-city take-home comparisons after living costs.", icon: DollarSign },
  { title: "Application Tracker", description: "Move from research into action by saving jobs, deadlines, statuses, and notes in one place.", icon: Briefcase },
  { title: "Learning Paths", description: "Recommend projects, courses, and certifications based on the role you want and the market gaps.", icon: BookOpen },
  { title: "Relocation Notes", description: "Collect language, visa, and relocation considerations for each location you compare.", icon: MapPin },
];

function normalizeKey(value: string) {
  return value.trim().toLowerCase();
}

function dedupeListings(listings: JobListing[]) {
  const seen = new Set<string>();

  return listings.filter((listing) => {
    const key = normalizeKey(listing.url || `${listing.title}-${listing.company}`);
    if (!key || seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function formatCompactNumber(value: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function formatMoneyTick(value: number) {
  return `$${Math.round(value / 1000)}k`;
}

function buildComparisonSalaryData(analyses: MarketAnalysis[]) {
  const roles = Array.from(new Set(analyses.flatMap((analysis) => analysis.salaries.slice(0, 5).map((salary) => salary.role)))).slice(0, 6);

  return roles.map((role) => {
    const point: Record<string, string | number> = { role };
    analyses.forEach((analysis, index) => {
      point[`loc${index}`] = analysis.salaries.find((salary) => salary.role === role)?.avg || 0;
    });
    return point;
  });
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();

  const [location, setLocation] = useState("");
  const [compareLocation, setCompareLocation] = useState("");
  const [loading, setLoading] = useState(false);
  const [compareLoading, setCompareLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeTab, setActiveTab] = useState("general");
  const [analyses, setAnalyses] = useState<MarketAnalysis[]>([]);
  const cacheRef = useRef<Record<string, MarketAnalysis>>({});

  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);

  const [selectedRole, setSelectedRole] = useState("");
  const [roleInput, setRoleInput] = useState("");
  const [roleListings, setRoleListings] = useState<JobListing[]>([]);
  const [roleListingsPage, setRoleListingsPage] = useState(0);
  const [roleListingsHasMore, setRoleListingsHasMore] = useState(false);
  const [roleListingsLoading, setRoleListingsLoading] = useState(false);
  const [roleListingsError, setRoleListingsError] = useState("");

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const primaryAnalysis = analyses[0];
  const fallbackRoleListings = primaryAnalysis && selectedRole ? filterRelevantListings(primaryAnalysis.listings, selectedRole) : [];
  const displayedRoleListings = roleListings.length > 0 ? roleListings : fallbackRoleListings.slice(0, 6);
  const roleSalaryMatch = primaryAnalysis ? findBestSalaryMatch(primaryAnalysis.salaries, selectedRole) : null;
  const personalizedInsights = primaryAnalysis && selectedRole
    ? buildPersonalizedInsights(primaryAnalysis, selectedRole, [], roleSalaryMatch, displayedRoleListings.length)
    : "";
  const domainChartData = primaryAnalysis?.domains.slice(0, 6) || [];
  const skillChartData = primaryAnalysis?.skills.slice(0, 8) || [];
  const salaryChartData = primaryAnalysis?.salaries.slice(0, 6) || [];
  const workModeChartData = primaryAnalysis?.modes.slice(0, 6) || [];
  const languageChartData = primaryAnalysis?.languages.slice(0, 6) || [];
  const comparisonSalaryData = buildComparisonSalaryData(analyses);
  const comparisonJobsData = analyses.map((analysis) => ({ location: analysis.location, totalJobs: analysis.totalJobs }));

  useEffect(() => {
    if (!selectedRole.trim() && primaryAnalysis?.salaries?.[0]?.role) {
      setSelectedRole(primaryAnalysis.salaries[0].role);
      setRoleInput(primaryAnalysis.salaries[0].role);
    }
  }, [primaryAnalysis, selectedRole]);

  useEffect(() => {
    if (!primaryAnalysis || !selectedRole.trim()) {
      setRoleListings([]);
      setRoleListingsHasMore(false);
      setRoleListingsPage(0);
      setRoleListingsError("");
      return;
    }

    const fallback = dedupeListings(filterRelevantListings(primaryAnalysis.listings, selectedRole).slice(0, 6));

    if (activeTab !== "foryou") {
      setRoleListings(fallback);
      setRoleListingsHasMore(false);
      setRoleListingsPage(0);
      setRoleListingsError("");
      return;
    }

    let cancelled = false;

    async function loadInitialRoleListings() {
      setRoleListingsLoading(true);
      setRoleListingsError("");

      try {
        const response = await fetchRoleJobListings(primaryAnalysis.location, selectedRole, 0, 6);
        if (cancelled) {
          return;
        }

        setRoleListings(dedupeListings([...response.listings, ...fallback]));
        setRoleListingsPage(response.page);
        setRoleListingsHasMore(response.hasMore);
      } catch (error) {
        if (cancelled) {
          return;
        }

        setRoleListings(fallback);
        setRoleListingsPage(0);
        setRoleListingsHasMore(false);
        setRoleListingsError(error instanceof Error ? error.message : "Unable to load live role-specific listings.");
      } finally {
        if (!cancelled) {
          setRoleListingsLoading(false);
        }
      }
    }

    void loadInitialRoleListings();

    return () => {
      cancelled = true;
    };
  }, [activeTab, primaryAnalysis, selectedRole]);

  const handleLocationChange = (value: string) => {
    setLocation(value);

    if (value.trim().length > 0) {
      const filtered = ALL_LOCATIONS.filter((item) => item.toLowerCase().includes(value.toLowerCase())).slice(0, 8);
      setSuggestions(filtered);
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  const runAnalysis = async (targetLocation: string, isCompareAdd = false) => {
    const trimmedLocation = targetLocation.trim();
    if (!trimmedLocation) {
      return;
    }

    if (isCompareAdd) {
      const isMobile = window.innerWidth < 768;
      if (isMobile && analyses.length >= 2) {
        toast({ title: "Limit reached", description: "Mobile comparison is limited to 2 locations so the charts stay readable." });
        return;
      }

      if (analyses.some((analysis) => analysis.location.toLowerCase() === trimmedLocation.toLowerCase())) {
        toast({ title: "Already added", description: "This location is already in the comparison." });
        return;
      }
    }

    if (!isCompareAdd) {
      setLocation(trimmedLocation);
      setAnalyses([]);
      setActiveTab("general");
      setRoleListings([]);
      setRoleListingsHasMore(false);
      setRoleListingsError("");
    }

    setShowSuggestions(false);

    const cacheKey = normalizeKey(trimmedLocation);
    if (cacheRef.current[cacheKey]) {
      setAnalyses((current) => (isCompareAdd ? [...current, cacheRef.current[cacheKey]] : [cacheRef.current[cacheKey]]));
      if (isCompareAdd) {
        setCompareLocation("");
      }
      return;
    }

    let progressTimer: number | undefined;
    if (isCompareAdd) {
      setCompareLoading(true);
    } else {
      setLoading(true);
      setProgress(12);
      progressTimer = window.setInterval(() => {
        setProgress((current) => Math.min(current + 10, 90));
      }, 500);
    }

    try {
      const data = await analyzeJobMarket(trimmedLocation);
      cacheRef.current[cacheKey] = data;
      setAnalyses((current) => (isCompareAdd ? [...current, data] : [data]));
      if (isCompareAdd) {
        setCompareLocation("");
      } else {
        setProgress(100);
      }
    } catch (error) {
      toast({
        title: "Analysis failed",
        description: error instanceof Error ? error.message : "Unable to analyze this location right now.",
        variant: "destructive",
      });
    } finally {
      if (progressTimer) {
        window.clearInterval(progressTimer);
      }

      if (isCompareAdd) {
        setCompareLoading(false);
      } else {
        window.setTimeout(() => setLoading(false), 250);
      }
    }
  };

  const handleAnalyze = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runAnalysis(location);
  };

  const handleLoadMoreRoleListings = async () => {
    if (!primaryAnalysis || !selectedRole.trim() || roleListingsLoading || !roleListingsHasMore) {
      return;
    }

    setRoleListingsLoading(true);
    setRoleListingsError("");

    try {
      const response = await fetchRoleJobListings(primaryAnalysis.location, selectedRole, roleListingsPage + 1, 6);
      setRoleListings(dedupeListings([...roleListings, ...response.listings]));
      setRoleListingsPage(response.page);
      setRoleListingsHasMore(response.hasMore && response.listings.length > 0);
    } catch (error) {
      setRoleListingsError(error instanceof Error ? error.message : "Unable to load more job listings right now.");
    } finally {
      setRoleListingsLoading(false);
    }
  };

  const applySelectedRole = () => {
    const trimmedRole = roleInput.trim();
    if (!trimmedRole) {
      return;
    }

    setSelectedRole(trimmedRole);
  };

  const handleRemoveAnalysis = (locationToRemove: string) => {
    setAnalyses((current) => current.filter((analysis) => analysis.location !== locationToRemove));
    setRoleListings([]);
    setRoleListingsHasMore(false);
    setRoleListingsPage(0);
    setRoleListingsError("");
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans relative transition-colors duration-300">
      <nav className="sticky top-0 z-50 backdrop-blur-xl bg-background/80 border-b border-border/50 px-6 py-4 transition-all">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-primary/20 p-1.5 rounded-lg border border-primary/30">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <span className="text-lg font-bold tracking-wide">Trailblazer</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary border border-border">
              <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-primary to-accent flex items-center justify-center text-[10px] font-bold text-primary-foreground">
                {user?.email?.charAt(0).toUpperCase() || "U"}
              </div>
              <span className="text-sm font-medium text-foreground/80">{user?.email}</span>
            </div>
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={signOut} className="hover:bg-destructive/10 hover:text-destructive transition-colors border border-border/50 rounded-full w-9 h-9 p-0 flex items-center justify-center" aria-label="Log out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-8 relative z-10">
        <div className="max-w-2xl mx-auto mb-10 mt-6 relative" ref={searchRef}>
          <form onSubmit={handleAnalyze} className="flex gap-3">
            <div className="relative flex-1 group">
              <div className="absolute inset-0 bg-gradient-to-r from-primary to-accent rounded-lg blur opacity-10 group-focus-within:opacity-30 transition-opacity duration-500 pointer-events-none" />
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground z-10" />
              <Input
                value={location}
                onChange={(event) => handleLocationChange(event.target.value)}
                onFocus={() => { if (location.trim().length > 0) setShowSuggestions(true); }}
                placeholder="Search a city, state, or country..."
                className="pl-12 h-14 text-base bg-card border-border hover:border-primary/50 focus-visible:ring-primary rounded-lg relative z-10 shadow-sm"
                disabled={loading}
              />

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-lg shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2">
                  <ul className="max-h-60 overflow-y-auto no-scrollbar">
                    {suggestions.map((suggestion) => (
                      <li key={suggestion}>
                        <button
                          type="button"
                          onClick={() => void runAnalysis(suggestion)}
                          className="w-full text-left px-5 py-3 hover:bg-secondary focus:bg-secondary transition-colors flex items-center justify-between text-sm outline-none"
                        >
                          <span className="text-foreground/90 font-medium">{suggestion}</span>
                          <ChevronRight className="h-3 w-3 text-muted-foreground" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <Button type="submit" disabled={loading || !location.trim()} className="h-14 px-8 font-semibold rounded-lg shadow-md transition-all">
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Analyze"}
            </Button>
          </form>
        </div>

        {loading && (
          <div className="max-w-2xl mx-auto mb-10 space-y-3 animate-in fade-in zoom-in-95 duration-500">
            <Progress value={progress} className="h-2.5 bg-secondary overflow-hidden rounded-full [&>div]:bg-primary" />
            <p className="text-sm font-medium text-muted-foreground text-center animate-pulse">
              {progress < 40 ? "Collecting local job signals and salary references..." : progress < 75 ? "Turning those signals into charts and market summaries..." : "Preparing role-specific recommendations..."}
            </p>
          </div>
        )}

        {analyses.length === 0 && !loading && (
          <div className="max-w-5xl mx-auto mt-16 animate-in slide-in-from-bottom-4 duration-700">
            <div className="text-center mb-12">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-primary/10 mb-6 border border-primary/20 shadow-lg shadow-primary/5">
                <MapPin className="h-8 w-8 text-primary" />
              </div>
              <h2 className="text-3xl font-bold text-foreground mb-4 tracking-tight">Explore the job market by location</h2>
              <p className="text-muted-foreground max-w-lg mx-auto leading-relaxed">Analyze hiring demand, salary ranges, work modes, and role-specific openings for the locations that matter to you.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {POPULAR_HUBS.map((hub) => (
                <button
                  key={hub.name}
                  type="button"
                  onClick={() => void runAnalysis(hub.name)}
                  className="text-left p-6 rounded-2xl border border-border bg-card hover:bg-secondary focus:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all duration-300 hover:-translate-y-1 hover:shadow-xl group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">{hub.name}</h3>
                    <TrendingUp className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <p className="text-sm text-foreground/60 leading-relaxed">{hub.desc}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {analyses.length > 0 && !loading && primaryAnalysis && (
          <div className="animate-in fade-in duration-700 slide-in-from-bottom-4">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <div className="flex justify-center mb-8">
                <TabsList className="bg-card border border-border p-1 shadow-sm rounded-xl flex flex-wrap justify-center gap-1 h-auto">
                  <TabsTrigger value="general" className="rounded-lg px-6 py-2">General</TabsTrigger>
                  <TabsTrigger value="foryou" className="rounded-lg px-6 py-2">For You</TabsTrigger>
                  <TabsTrigger value="compare" className="rounded-lg px-6 py-2">Compare</TabsTrigger>
                  <TabsTrigger value="explore" className="rounded-lg px-6 py-2">More Pages</TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="general" className="space-y-8 mt-0 focus-visible:outline-none focus-visible:ring-0">
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                  <SummaryCard icon={Briefcase} label="Active Jobs" value={formatCompactNumber(primaryAnalysis.totalJobs)} />
                  <SummaryCard icon={DollarSign} label="Avg Salary" value={primaryAnalysis.avgSalary} />
                  <SummaryCard icon={TrendingUp} label="Top Domain" value={primaryAnalysis.topDomain} />
                  <SummaryCard icon={Users} label="Top Mode" value={primaryAnalysis.topMode} />
                  <SummaryCard icon={Globe} label="Top Language" value={primaryAnalysis.topLanguage} />
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                  <ChartCard title="Domain Distribution" description="X-axis: job domain. Y-axis: number of analyzed openings in each domain.">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={domainChartData} margin={{ top: 12, right: 16, left: -12, bottom: 36 }}>
                        <CartesianGrid vertical={false} strokeDasharray="3 3" />
                        <XAxis dataKey="name" angle={-18} textAnchor="end" height={68} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Domain", position: "insideBottom", offset: -10 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Open roles", angle: -90, position: "insideLeft" }} />
                        <Tooltip cursor={{ fill: "hsl(var(--secondary))" }} contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "none", borderRadius: "8px" }} formatter={(value: number) => [`${value} roles`, "Open roles"]} />
                        <Bar dataKey="count" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartCard>

                  <ChartCard title="Top Skills Mentioned" description="Y-axis: skill. X-axis: how often the skill appears across the analyzed job set.">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={skillChartData} layout="vertical" margin={{ top: 12, right: 16, left: 20, bottom: 24 }}>
                        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Mentions in analyzed listings", position: "insideBottom", offset: -5 }} />
                        <YAxis type="category" dataKey="name" width={118} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
                        <Tooltip cursor={{ fill: "hsl(var(--secondary))" }} contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "none", borderRadius: "8px" }} formatter={(value: number) => [`${value} mentions`, "Skill demand"]} />
                        <Bar dataKey="count" fill="hsl(var(--accent))" radius={[0, 6, 6, 0]} barSize={20} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartCard>
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                  <ChartCard title="Average Salary by Role" description="Y-axis: role title. X-axis: estimated average annual salary in USD.">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={salaryChartData} layout="vertical" margin={{ top: 12, right: 16, left: 20, bottom: 24 }}>
                        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                        <XAxis type="number" tickFormatter={formatMoneyTick} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Average annual salary (USD)", position: "insideBottom", offset: -5 }} />
                        <YAxis type="category" dataKey="role" width={132} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
                        <Tooltip cursor={{ fill: "hsl(var(--secondary))" }} contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "none", borderRadius: "8px" }} formatter={(value: number) => [`$${value.toLocaleString()}`, "Average salary"]} />
                        <Bar dataKey="avg" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} barSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartCard>

                  <ChartCard title="Work Mode Breakdown" description="X-axis: work setup. Y-axis: number of openings identified with that work mode.">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={workModeChartData} margin={{ top: 12, right: 16, left: -12, bottom: 36 }}>
                        <CartesianGrid vertical={false} strokeDasharray="3 3" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Work setup", position: "insideBottom", offset: -10 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Listings count", angle: -90, position: "insideLeft" }} />
                        <Tooltip cursor={{ fill: "hsl(var(--secondary))" }} contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "none", borderRadius: "8px" }} formatter={(value: number) => [`${value} listings`, "Work mode"]} />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]}>{workModeChartData.map((item, index) => <Cell key={`${item.name}-${index}`} fill={COLORS[index % COLORS.length]} />)}</Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartCard>
                </div>

                <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-6">
                  <Card className="border-border">
                    <CardHeader>
                      <CardTitle className="text-base">Language Requirements</CardTitle>
                      <CardDescription>X-axis: language. Y-axis: number of analyzed openings that mention each language requirement.</CardDescription>
                    </CardHeader>
                    <CardContent className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={languageChartData} margin={{ top: 12, right: 16, left: -12, bottom: 36 }}>
                          <CartesianGrid vertical={false} strokeDasharray="3 3" />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Language", position: "insideBottom", offset: -10 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Listings count", angle: -90, position: "insideLeft" }} />
                          <Tooltip cursor={{ fill: "hsl(var(--secondary))" }} contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "none", borderRadius: "8px" }} formatter={(value: number) => [`${value} listings`, "Language demand"]} />
                          <Bar dataKey="count" fill="hsl(var(--accent))" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card className="border border-border bg-card relative overflow-hidden shadow-sm">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[80px] rounded-full pointer-events-none" />
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2 text-foreground/90"><Sparkles className="h-5 w-5 text-primary" /> Regional Insight Summary</CardTitle>
                      <CardDescription>A concise interpretation of the charts for {primaryAnalysis.location}.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-line border-l-2 border-primary/30 pl-4">{primaryAnalysis.insights}</p>
                      <div className="flex flex-wrap gap-2">
                        {primaryAnalysis.skills.slice(0, 6).map((skill) => (
                          <Badge key={skill.name} variant="secondary" className="text-sm px-3 py-1 font-normal bg-secondary">{skill.name} <span className="ml-1 text-muted-foreground">({skill.count})</span></Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="foryou" className="space-y-8 mt-0 focus-visible:outline-none focus-visible:ring-0">
                <Card className="border-primary/20 bg-primary/5">
                  <CardContent className="p-6 flex flex-col xl:flex-row xl:items-end xl:justify-between gap-5">
                    <div className="space-y-2">
                      <p className="text-lg font-medium text-foreground">Personalized for your target role</p>
                      <p className="text-sm text-muted-foreground">Enter the job role you want, and this section will refresh the insights and listings for that role.</p>
                    </div>
                    <div className="w-full xl:max-w-sm space-y-3">
                      <div>
                        <p className="text-sm font-medium text-foreground/90 mb-2">Enter desired job role</p>
                        <div className="flex gap-2">
                          <Input
                            value={roleInput}
                            onChange={(event) => setRoleInput(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                applySelectedRole();
                              }
                            }}
                            placeholder="e.g. Software Engineer, Data Analyst, Product Manager"
                            className="bg-card"
                          />
                          <Button variant="secondary" onClick={applySelectedRole} disabled={!roleInput.trim()}>
                            Apply
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <div className="grid md:grid-cols-3 gap-4">
                  <SummaryCard icon={DollarSign} label="Role Salary" value={roleSalaryMatch ? formatMoneyTick(roleSalaryMatch.avg) : primaryAnalysis.avgSalary} />
                  <SummaryCard icon={Briefcase} label="Relevant Listings" value={String(displayedRoleListings.length)} />
                  <SummaryCard icon={Users} label="Best Work Mode" value={primaryAnalysis.topMode} />
                </div>

                <Card className="border border-border bg-card relative overflow-hidden shadow-sm">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[80px] rounded-full pointer-events-none" />
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2 text-foreground/90"><Sparkles className="h-5 w-5 text-primary" /> Role-Specific Career Insights</CardTitle>
                    <CardDescription>This summary updates when you switch the selected role.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <p className="text-sm text-foreground/80 leading-relaxed border-l-2 border-primary/30 pl-4">{personalizedInsights}</p>
                    <div className="flex flex-wrap gap-2">
                      {primaryAnalysis.skills.slice(0, 5).map((skill) => <Badge key={skill.name} variant="secondary" className="text-sm px-3 py-1 font-normal bg-secondary">{skill.name}</Badge>)}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border">
                  <CardHeader>
                    <CardTitle className="text-base">Relevant {selectedRole || "role-based"} listings around {primaryAnalysis.location}</CardTitle>
                    <CardDescription>These cards refresh for the chosen role. Load more runs another role-specific search around the same region.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {roleListingsLoading && displayedRoleListings.length === 0 ? (
                      <div className="flex items-center justify-center py-12 text-muted-foreground gap-3"><Loader2 className="h-5 w-5 animate-spin text-primary" /><span className="text-sm">Loading role-specific openings...</span></div>
                    ) : displayedRoleListings.length > 0 ? (
                      <div className="space-y-3 max-h-[440px] overflow-y-auto pr-2 no-scrollbar">
                        {displayedRoleListings.map((job, index) => (
                          <div key={`${job.url || job.title}-${index}`} className="flex items-start justify-between gap-4 p-4 rounded-xl border border-border bg-card hover:bg-secondary transition-all duration-200">
                            <div className="space-y-2 min-w-0">
                              <p className="font-semibold text-sm text-foreground">{job.title}</p>
                              <p className="text-xs text-muted-foreground">{job.company} | {job.location}</p>
                              <div className="flex gap-2 flex-wrap">
                                <Badge variant="outline" className="text-[10px] bg-background text-foreground/70">{job.domain}</Badge>
                                <Badge variant="outline" className="text-[10px] bg-background text-foreground/70">{job.mode}</Badge>
                                <Badge variant="secondary" className="text-[10px] bg-primary/10 text-primary border-none">{job.salary}</Badge>
                              </div>
                              {job.snippet && <p className="text-xs text-muted-foreground leading-relaxed">{job.snippet}</p>}
                            </div>
                            {job.url && (
                              <a href={job.url} target="_blank" rel="noopener noreferrer" aria-label={`View ${job.title}`} className="flex-shrink-0 p-2 rounded-full hover:bg-background text-muted-foreground hover:text-foreground transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">No clearly matched listings were found for this role yet. Try a broader role title to widen the search.</div>
                    )}

                    {roleListingsError && <p className="text-xs text-muted-foreground mt-4">Live role search is unavailable at the moment, so the dashboard is showing the best matches from the analyzed dataset instead.</p>}

                    <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3">
                      <p className="text-xs text-muted-foreground">{roleListingsHasMore ? "More searches are available for this role in the same region." : "You have reached the current search depth for this role and region."}</p>
                      <Button variant="outline" onClick={() => void handleLoadMoreRoleListings()} disabled={roleListingsLoading || !roleListingsHasMore}>{roleListingsLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}Load More</Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="compare" className="space-y-8 mt-0 focus-visible:outline-none focus-visible:ring-0">
                <div className="flex md:flex-row flex-col items-center justify-between gap-4 mb-6">
                  <div>
                    <h3 className="text-lg font-semibold">Compare Locations</h3>
                    <p className="text-sm text-muted-foreground">Existing results stay visible while another location is loading.</p>
                    {compareLoading && <p className="text-xs text-primary mt-2 flex items-center gap-2"><Loader2 className="h-3 w-3 animate-spin" /> Adding another market to the comparison...</p>}
                  </div>
                  <div className="flex gap-2 w-full md:w-auto">
                    <Input placeholder="e.g. London, UK" className="bg-card w-full md:w-64" value={compareLocation} onChange={(event) => setCompareLocation(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void runAnalysis(compareLocation, true); } }} />
                    <Button variant="default" onClick={() => void runAnalysis(compareLocation, true)} disabled={compareLoading || !compareLocation.trim()}>{compareLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4 mr-1" />} Add</Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {analyses.map((analysis) => (
                    <Card key={analysis.location} className="border-border">
                      <CardHeader className="pb-4">
                        <div className="flex items-start justify-between gap-3">
                          <CardTitle className="text-xl text-primary">{analysis.location}</CardTitle>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                            onClick={() => handleRemoveAnalysis(analysis.location)}
                            aria-label={`Remove ${analysis.location} from comparison`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex justify-between items-center py-2 border-b border-border"><span className="text-sm text-muted-foreground flex items-center gap-2"><Briefcase className="w-4 h-4" /> Active Jobs</span><span className="font-semibold text-foreground">{formatCompactNumber(analysis.totalJobs)}</span></div>
                        <div className="flex justify-between items-center py-2 border-b border-border"><span className="text-sm text-muted-foreground flex items-center gap-2"><DollarSign className="w-4 h-4" /> Avg Salary</span><span className="font-semibold text-foreground">{analysis.avgSalary}</span></div>
                        <div className="flex justify-between items-center py-2 border-b border-border"><span className="text-sm text-muted-foreground flex items-center gap-2"><TrendingUp className="w-4 h-4" /> Top Domain</span><span className="font-semibold text-foreground">{analysis.topDomain}</span></div>
                        <div className="flex justify-between items-center py-2 border-b border-border"><span className="text-sm text-muted-foreground flex items-center gap-2"><Users className="w-4 h-4" /> Top Mode</span><span className="font-semibold text-foreground">{analysis.topMode}</span></div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {analyses.length > 1 && (
                  <div className="grid lg:grid-cols-2 gap-6">
                    <ChartCard title="Total Jobs by Location" description="X-axis: location. Y-axis: estimated total active jobs captured for each market.">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={comparisonJobsData} margin={{ top: 12, right: 16, left: -12, bottom: 36 }}>
                          <CartesianGrid vertical={false} strokeDasharray="3 3" />
                          <XAxis dataKey="location" angle={-18} textAnchor="end" height={68} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Location", position: "insideBottom", offset: -10 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Estimated active jobs", angle: -90, position: "insideLeft" }} />
                          <Tooltip cursor={{ fill: "hsl(var(--secondary))" }} contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "none", borderRadius: "8px" }} formatter={(value: number) => [`${value.toLocaleString()} jobs`, "Active jobs"]} />
                          <Bar dataKey="totalJobs" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartCard>

                    <ChartCard title="Average Salary by Role Across Locations" description="X-axis: role. Y-axis: estimated average annual salary in USD, grouped by location.">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={comparisonSalaryData} margin={{ top: 12, right: 16, left: -12, bottom: 36 }}>
                          <CartesianGrid vertical={false} strokeDasharray="3 3" />
                          <XAxis dataKey="role" angle={-16} textAnchor="end" height={68} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Role", position: "insideBottom", offset: -10 }} />
                          <YAxis tickFormatter={formatMoneyTick} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} label={{ value: "Average salary (USD)", angle: -90, position: "insideLeft" }} />
                          <Tooltip cursor={{ fill: "hsl(var(--secondary))" }} contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "none", borderRadius: "8px" }} formatter={(value: number, name: string) => [`$${value.toLocaleString()}`, analyses[Number(name.replace("loc", ""))]?.location]} />
                          <Legend wrapperStyle={{ fontSize: "12px" }} formatter={(value) => analyses[Number(value.replace("loc", ""))]?.location} />
                          {analyses.map((analysis, index) => <Bar key={analysis.location} dataKey={`loc${index}`} fill={COLORS[index % COLORS.length]} radius={[4, 4, 0, 0]} />)}
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartCard>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="explore" className="space-y-8 mt-0 focus-visible:outline-none focus-visible:ring-0">
                <Card className="border-border bg-card/70">
                  <CardHeader>
                    <CardTitle className="text-xl">Suggested Next Pages</CardTitle>
                    <CardDescription>These are the highest-value pages to add if you want the product to move from analysis into long-term decision support.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {PAGE_IDEAS.map((page) => {
                      const Icon = page.icon;
                      return (
                        <div key={page.title} className="rounded-2xl border border-border bg-background/80 p-5 space-y-3 hover:border-primary/30 transition-colors">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center"><Icon className="h-5 w-5 text-primary" /></div>
                          <div>
                            <p className="font-semibold text-foreground">{page.title}</p>
                            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{page.description}</p>
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>
    </div>
  );
}

function ChartCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="h-72">{children}</CardContent>
    </Card>
  );
}

function SummaryCard({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <Card className="border border-border bg-card hover:border-primary/30 transition-all duration-300 shadow-sm">
      <CardContent className="p-5 flex flex-col justify-center gap-3">
        <div className="flex items-center gap-3">
          <div className="shrink-0 w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20"><Icon className="h-5 w-5 text-primary" /></div>
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{label}</p>
        </div>
        <p className="font-bold text-2xl text-foreground truncate">{value}</p>
      </CardContent>
    </Card>
  );
}
