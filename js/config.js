// Supabase connection. The URL and the anon/publishable key are meant to be public
// (they ship inside every web app); Row Level Security in supabase/schema.sql protects the data.
// NEVER put the service_role / secret key here — this repository is public.
// Leave both empty to run the game fully offline.
window.MOCHI_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: ""
};
