const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const ROLE_QUERY_TEMPLATES = [
  (jobRole: string, location: string) => `${jobRole} jobs in ${location}`,
  (jobRole: string, location: string) => `${jobRole} openings in ${location}`,
  (jobRole: string, location: string) => `${location} ${jobRole} careers`,
  (jobRole: string, location: string) => `${jobRole} hiring near ${location}`,
  (jobRole: string, location: string) => `${jobRole} remote hybrid onsite ${location}`,
  (jobRole: string, location: string) => `${jobRole} companies hiring ${location}`,
];

function normalizeText(value: string) {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

function dedupeByUrl(results: any[]) {
  const seen = new Set<string>();

  return results.filter((item) => {
    const key = normalizeText(item.url || item.title || '');
    if (!key || seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function inferMode(text: string) {
  const lower = normalizeText(text);
  if (lower.includes('hybrid')) return 'Hybrid';
  if (lower.includes('remote')) return 'Remote';
  if (lower.includes('on-site') || lower.includes('onsite')) return 'On-site';
  return 'Not specified';
}

function inferDomain(text: string) {
  const lower = normalizeText(text);
  if (/(data|analytics|machine learning|artificial intelligence|\bai\b)/.test(lower)) return 'Data & AI';
  if (/(product|roadmap|stakeholder)/.test(lower)) return 'Product';
  if (/(design|ux|ui|research)/.test(lower)) return 'Design';
  if (/(marketing|growth|seo|content)/.test(lower)) return 'Marketing';
  if (/(sales|account executive|bdr|business development)/.test(lower)) return 'Sales';
  if (/(finance|fp&a|accounting|analyst)/.test(lower)) return 'Finance';
  if (/(operations|supply chain|logistics|program manager)/.test(lower)) return 'Operations';
  return 'Engineering';
}

function extractSalary(text: string) {
  const match = text.match(/((?:USD|EUR|GBP|\$|€|£)\s?\d[\d,.kK]*(?:\s?-\s?(?:USD|EUR|GBP|\$|€|£)?\s?\d[\d,.kK]*)?)/i);
  return match ? match[1].replace(/\s+/g, ' ') : 'Not listed';
}

function inferCompany(title: string) {
  const separators = [' at ', ' - ', ' | ', ' / '];

  for (const separator of separators) {
    const parts = title.split(separator);
    if (parts.length > 1) {
      return parts[parts.length - 1].trim();
    }
  }

  return 'Company not listed';
}

function cleanTitle(title: string, jobRole: string) {
  const segments = title.split(/\s(?:-|\/|\|)\s/).map((part) => part.trim()).filter(Boolean);
  const roleLower = normalizeText(jobRole);
  const matched = segments.find((segment) => normalizeText(segment).includes(roleLower));
  return matched || segments[0] || title || jobRole;
}

function mapSearchResultToListing(result: any, location: string, jobRole: string) {
  const title = cleanTitle(result.title || jobRole, jobRole);
  const combinedText = `${result.title || ''} ${result.description || ''}`;

  return {
    title,
    company: inferCompany(result.title || ''),
    domain: inferDomain(combinedText),
    location,
    mode: inferMode(combinedText),
    salary: extractSalary(combinedText),
    url: result.url || '',
    snippet: result.description || '',
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { location, jobRole, page = 0, limit = 6, mode = 'analysis' } = await req.json();

    if (!location) {
      return new Response(
        JSON.stringify({ success: false, error: 'Location is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = Deno.env.get('FIRECRAWL_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Firecrawl connector not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Searching jobs for location:', location);

    let queries: string[] = [];
    let scrapeOptions: { formats: string[] } | undefined;

    if (mode === 'role-listings' && jobRole) {
      const start = Number(page) * 2;
      queries = ROLE_QUERY_TEMPLATES.slice(start, start + 2).map((template) => template(jobRole, location));
    } else {
      queries = [
        `jobs hiring in ${location}`,
        `${location} job openings salary requirements`,
      ];
      scrapeOptions = { formats: ['markdown'] };
    }

    if (queries.length === 0) {
      return new Response(
        JSON.stringify({ success: true, listings: [], hasMore: false, page: Number(page) }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const responses = await Promise.all(
      queries.map(async (query) => {
        const response = await fetch('https://api.firecrawl.dev/v1/search', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query,
            limit: mode === 'role-listings' ? Math.max(Number(limit), 3) : 6,
            scrapeOptions,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          console.error('Firecrawl search failed:', response.status, data);
          return [];
        }

        return Array.isArray(data.data) ? data.data : [];
      })
    );

    const allResults = dedupeByUrl(responses.flat());

    console.log(`Found ${allResults.length} results for ${location} (${mode})`);

    if (mode === 'role-listings' && jobRole) {
      const listings = allResults.slice(0, Number(limit)).map((result) => mapSearchResultToListing(result, location, jobRole));
      const hasMore = Number(page) < Math.floor((ROLE_QUERY_TEMPLATES.length - 1) / 2);

      return new Response(
        JSON.stringify({
          success: true,
          listings,
          hasMore,
          page: Number(page),
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: allResults.map((result: any) => ({
          url: result.url,
          title: result.title || '',
          description: result.description || '',
          markdown: result.markdown || '',
        })),
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in firecrawl-jobs:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Failed to scrape jobs' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
