import { createClient } from "@supabase/supabase-js";

import { sessionStorage } from "./session/sessionStorage";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** False when .env is missing. The app still opens, and says that it cannot save online. */
export const isBackendConfigured = Boolean(url && key);

export const supabase = createClient(url || "http://localhost:54321", key || "not-configured", {
    auth: { storage: sessionStorage, persistSession: true, autoRefreshToken: isBackendConfigured, detectSessionInUrl: false },
});
