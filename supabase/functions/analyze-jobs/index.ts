const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { location, rawData } = await req.json();

    const AI_API_KEY = Deno.env.get('AI_API_KEY');
    if (!AI_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'AI_API_KEY not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const curatedSources = Array.isArray(rawData) ? rawData.slice(0, 8) : [];
    const combinedContent = curatedSources
      .map((item: any) => `Title: ${item.title}\nURL: ${item.url}\nContent: ${item.markdown?.substring(0, 900) || item.description || ''}`)
      .join('\n\n---\n\n');

    const systemPrompt = `You are a job market analyst. Analyze the following scraped job data for the location "${location}" and return a structured JSON response using the tool provided. Extract real data from the content. If data is sparse, make reasonable estimates based on what's available. Keep the output grounded in the supplied sources, concise, and suitable for charts with correct labels. Always provide complete data for all fields.`;

    const userPrompt = `Analyze this job market data for "${location}". Use only the strongest available evidence from the scraped listings, avoid duplicates, and include up to 12 representative job listings with realistic titles and metadata.\n\n${combinedContent.substring(0, 9000)}`;

    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'job_market_analysis',
            description: 'Return structured job market analysis',
            parameters: {
              type: 'object',
              properties: {
                location: { type: 'string' },
                totalJobs: { type: 'number', description: 'Estimated number of active jobs' },
                avgSalary: { type: 'string', description: 'Average salary range e.g. "$60k - $90k"' },
                topDomain: { type: 'string' },
                topMode: { type: 'string' },
                topLanguage: { type: 'string' },
                domains: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: { name: { type: 'string' }, count: { type: 'number' } },
                    required: ['name', 'count']
                  }
                },
                skills: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: { name: { type: 'string' }, count: { type: 'number' } },
                    required: ['name', 'count']
                  }
                },
                languages: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: { name: { type: 'string' }, count: { type: 'number' } },
                    required: ['name', 'count']
                  }
                },
                modes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: { name: { type: 'string' }, count: { type: 'number' } },
                    required: ['name', 'count']
                  }
                },
                salaries: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      role: { type: 'string' },
                      min: { type: 'number' },
                      max: { type: 'number' },
                      avg: { type: 'number' }
                    },
                    required: ['role', 'min', 'max', 'avg']
                  }
                },
                listings: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      company: { type: 'string' },
                      domain: { type: 'string' },
                      location: { type: 'string' },
                      mode: { type: 'string' },
                      salary: { type: 'string' },
                      url: { type: 'string' }
                    },
                    required: ['title', 'company', 'domain', 'location', 'mode', 'salary', 'url']
                  }
                },
                insights: { type: 'string', description: 'A 3-5 sentence AI summary of the job market in this region with actionable advice.' }
              },
              required: ['location', 'totalJobs', 'avgSalary', 'topDomain', 'topMode', 'topLanguage', 'domains', 'skills', 'languages', 'modes', 'salaries', 'listings', 'insights'],
              additionalProperties: false
            }
          }
        }],
        tool_choice: { type: 'function', function: { name: 'job_market_analysis' } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limited. Please try again shortly.' }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits exhausted. Please add funds.' }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errText = await response.text();
      console.error('AI gateway error:', response.status, errText);
      throw new Error('AI analysis failed');
    }

    const aiResult = await response.json();
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0];
    
    if (!toolCall) {
      throw new Error('No structured response from AI');
    }

    const analysis = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(analysis), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in analyze-jobs:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Analysis failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
