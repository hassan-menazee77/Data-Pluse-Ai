import { createClient, SupabaseClient } from "@supabase/supabase-js";

let supabaseInstance: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient | null> | null = null;

export async function initSupabase(): Promise<SupabaseClient | null> {
  if (supabaseInstance) return supabaseInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    // 1. Try process / import.meta template variables
    const metaEnv = (import.meta as any).env || {};
    let url = metaEnv.VITE_SUPABASE_URL || "";
    let key = metaEnv.VITE_SUPABASE_ANON_KEY || "";

    // 2. Failsafe: Fetch from Backend config if missing
    if (!url || !key) {
      try {
        const response = await fetch("/api/config");
        if (response.ok) {
          const config = await response.json();
          url = config.supabaseUrl || "";
          key = config.supabaseAnonKey || "";
        }
      } catch (e) {
        console.error("Failed to fetch Supabase dynamic configuration", e);
      }
    }

    if (!url || !key) {
      console.warn("Supabase configuration keys are missing. Please enter them in your .env or Environment Settings.");
      return null;
    }

    supabaseInstance = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });

    return supabaseInstance;
  })();

  return initPromise;
}

export function getSupabase(): SupabaseClient | null {
  return supabaseInstance;
}
