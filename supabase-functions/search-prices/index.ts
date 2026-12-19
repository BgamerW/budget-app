const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (!request.headers.get("Authorization")) {
      return new Response(JSON.stringify({ error: "Authentification requise." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const apiKey = Deno.env.get("SERPAPI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Configurez SERPAPI_API_KEY dans les secrets Supabase." }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { term, category = "all" } = await request.json();
    if (!term || term.trim().length < 2) {
      return new Response(JSON.stringify({ error: "Requête trop courte." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const searches = [
      { source: "Amazon", category: "Neuf", engine: "google_shopping", query: `${term.trim()} site:amazon.fr` },
      { source: "Leboncoin", category: "Occasion", engine: "google", query: `${term.trim()} site:leboncoin.fr` },
      { source: "Vinted", category: "Occasion", engine: "google", query: `${term.trim()} site:vinted.fr` },
    ].filter(search => category === "all" || search.category === category);

    const results: any[] = [];
    for (const search of searches) {
      const params = new URLSearchParams({
        api_key: apiKey,
        engine: search.engine,
        q: search.query,
        google_domain: "google.fr",
        hl: "fr",
        gl: "fr",
        num: "10",
      });
      const response = await fetch(`https://serpapi.com/search.json?${params}`);
      if (!response.ok) continue;
      const payload = await response.json();
      const items = payload.shopping_results || payload.organic_results || [];
      for (const item of items.slice(0, 8)) {
        results.push({
          title: item.title,
          source: search.source,
          category: search.category,
          price: item.price || item.extracted_price ? String(item.price || `${item.extracted_price} €`) : "Prix à vérifier",
          url: item.link,
          checked: new Date().toISOString().slice(0, 10),
        });
      }
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
