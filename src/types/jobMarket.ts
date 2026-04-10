export interface JobListing {
  title: string;
  company: string;
  domain: string;
  location: string;
  mode: string;
  salary: string;
  url: string;
  snippet?: string;
}

export interface DomainData {
  name: string;
  count: number;
}

export interface SkillData {
  name: string;
  count: number;
}

export interface LanguageData {
  name: string;
  count: number;
}

export interface ModeData {
  name: string;
  count: number;
}

export interface SalaryData {
  role: string;
  min: number;
  max: number;
  avg: number;
}

export interface TrendData {
  year: string;
  demand: number;
}

export interface RadarData {
  subject: string;
  score: number;
  fullMark: number;
}

export interface MarketAnalysis {
  location: string;
  totalJobs: number;
  avgSalary: string;
  topDomain: string;
  topMode: string;
  topLanguage: string;
  domains: DomainData[];
  skills: SkillData[];
  languages: LanguageData[];
  modes: ModeData[];
  salaries: SalaryData[];
  listings: JobListing[];
  insights: string;
  trends?: TrendData[];
  radar?: RadarData[];
}

export interface RoleJobListingsResponse {
  listings: JobListing[];
  hasMore: boolean;
  page: number;
}
