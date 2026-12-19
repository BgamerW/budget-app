window.BudgetSupabase = {
  configured: false,
  config: null,
  client: null,
  async initialize() {
    const saved = localStorage.getItem("budget_supabase_config");
    if (saved) {
      try { this.config = JSON.parse(saved); } catch (_) {}
    }
    if (!window.supabase?.createClient || !this.config?.url || !this.config?.anonKey) return null;
    this.client = window.supabase.createClient(this.config.url, this.config.anonKey);
    this.configured = true;
    return this.client;
  },
  async saveConfig(url, anonKey) {
    const cleanUrl = url.trim().replace(/\/+$/, "");
    const cleanKey = anonKey.trim();
    if (!/^https:\/\/[a-z0-9.-]+\.supabase\.co$/i.test(cleanUrl)) {
      throw new Error("URL Supabase invalide. Exemple : https://xxxx.supabase.co");
    }
    if (!cleanKey || cleanKey.length < 20) {
      throw new Error("La clé anonyme Supabase est requise.");
    }
    this.config = { url: cleanUrl, anonKey: cleanKey };
    localStorage.setItem("budget_supabase_config", JSON.stringify(this.config));
    return this.initialize();
  },
  resetConfig() {
    this.config = null;
    this.client = null;
    this.configured = false;
    localStorage.removeItem("budget_supabase_config");
  },
  async testConnection() {
    if (!this.configured || !this.client) throw new Error("Supabase n'est pas activé.");
    const response = await fetch(`${this.config.url}/rest/v1/`, {
      headers: { apikey: this.config.anonKey }
    });
    if (!response.ok) throw new Error(`Connexion refusée (${response.status}). Vérifiez l'URL et la clé.`);
    return true;
  },
  async resetPassword(email) {
    if (!this.client) throw new Error("Supabase n'est pas configuré.");
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await this.client.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  },
  async signUp(email, password, name) {
    if (!this.client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await this.client.auth.signUp({
      email,
      password,
      options: { data: { name } }
    });
    if (error) throw error;
    return data.user;
  },
  async signIn(email, password) {
    if (!this.client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.user;
  },
  async signOut() {
    if (!this.client) return;
    await this.client.auth.signOut();
  },
  async getSession() {
    if (!this.client) return null;
    const { data } = await this.client.auth.getSession();
    return data.session;
  },
  async syncSave(state) {
    if (!this.client) return false;
    const session = await this.getSession();
    if (!session) return false;
    const { error } = await this.client.from("app_state").upsert({
      user_id: session.user.id,
      data: state,
      revision: Number(state.revision || 0),
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    if (error) throw error;
    const watches = (state.projects || []).flatMap(project =>
      (project.products || [])
        .filter(product => Number(product.targetPrice || 0) > 0)
        .map(product => ({
          user_id: session.user.id,
          product_id: product.id,
          product_name: product.name,
          target_price: Number(product.targetPrice),
          active: true
        }))
    );
    await this.client.from("price_watch").delete().eq("user_id", session.user.id);
    if (watches.length) {
      const { error: watchError } = await this.client.from("price_watch").insert(watches);
      if (watchError) throw watchError;
    }
    return true;
  },
  async syncLoad() {
    if (!this.client) return null;
    const session = await this.getSession();
    if (!session) return null;
    const { data, error } = await this.client.from("app_state").select("data").eq("user_id", session.user.id).maybeSingle();
    if (error) throw error;
    return data?.data || null;
  },
  async getSyncLog() {
    if (!this.client) return [];
    const session = await this.getSession();
    if (!session) return [];
    const { data, error } = await this.client
      .from("sync_log")
      .select("status,message,created_at")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending:false })
      .limit(20);
    if (error) throw error;
    return data || [];
  },
  async uploadImage(file) {
    if (!this.client) throw new Error("Supabase n'est pas configuré.");
    const session = await this.getSession();
    if (!session) throw new Error("Connectez-vous avant d'importer une image.");
    if (!file.type?.startsWith("image/")) throw new Error("Le fichier doit être une image.");
    if (file.size > 5 * 1024 * 1024) throw new Error("L'image ne doit pas dépasser 5 Mo.");
    const extension = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${session.user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
    const { error } = await this.client.storage.from("budget-images").upload(path, file, {
      cacheControl:"3600",
      upsert:false,
      contentType:file.type
    });
    if (error) throw error;
    const { data, error: signedError } = await this.client.storage.from("budget-images").createSignedUrl(path, 60 * 60 * 24 * 365);
    if (signedError) throw signedError;
    return data.signedUrl;
  },
  async deleteUserState() {
    if (!this.client) return;
    const session = await this.getSession();
    if (!session) throw new Error("Aucune session active.");
    const { error } = await this.client.from("app_state").delete().eq("user_id", session.user.id);
    if (error) throw error;
  },
  async deleteSignedImage(url) {
    if (!this.client || !url) return;
    try {
      const marker = "/budget-images/";
      const position = url.indexOf(marker);
      if (position < 0) return;
      const path = decodeURIComponent(url.slice(position + marker.length).split("?")[0]);
      await this.client.storage.from("budget-images").remove([path]);
    } catch (_) {
      console.warn("Ancienne image non supprimée.");
    }
  },
  async liveSearch(term, category = "all") {
    if (!this.client) throw new Error("Supabase n'est pas configuré.");
    const session = await this.getSession();
    if (!session) throw new Error("Connectez-vous avant d'utiliser la recherche live.");
    const { data, error } = await this.client.functions.invoke("search-prices", {
      body: { term, category }
    });
    if (error) throw error;
    return data;
  }
};
