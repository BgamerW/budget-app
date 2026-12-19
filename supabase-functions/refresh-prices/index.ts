import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async () => {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const serpApiKey = Deno.env.get("SERPAPI_API_KEY");
    if (!supabaseUrl || !serviceRoleKey || !serpApiKey) {
      return new Response(JSON.stringify({ error: "Secrets Supabase manquants." }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: watches, error } = await supabase
      .from("price_watch")
      .select("*")
      .eq("active", true);
    if (error) throw error;

    const alerts: any[] = [];
    for (const watch of watches || []) {
      const params = new URLSearchParams({
        api_key: serpApiKey,
        engine: "google_shopping",
        q: watch.product_name,
        google_domain: "google.fr",
        hl: "fr",
        gl: "fr",
        num: "5",
      });
      const response = await fetch(`https://serpapi.com/search.json?${params}`);
      if (!response.ok) continue;
      const payload = await response.json();
      const prices = (payload.shopping_results || [])
        .map((item: any) => item.extracted_price)
        .filter((price: number) => typeof price === "number");
      if (!prices.length) continue;
      const lowest = Math.min(...prices);
      await supabase.from("price_watch").update({
        last_price: lowest,
        last_checked_at: new Date().toISOString(),
      }).eq("id", watch.id);
      await supabase.from("sync_log").insert({
        user_id: watch.user_id,
        status: lowest <= watch.target_price ? "alert" : "checked",
        message: `${watch.product_name}: ${lowest} €`,
      });
      if (lowest <= watch.target_price) {
        alerts.push({ user_id: watch.user_id, product_id: watch.product_id, product_name: watch.product_name, price: lowest, target_price: watch.target_price });
      }
    }

    return new Response(JSON.stringify({ checked: watches?.length || 0, alerts }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
