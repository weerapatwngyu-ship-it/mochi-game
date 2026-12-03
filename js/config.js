// Supabase connection. The URL and the anon/publishable key are meant to be public
// (they ship inside every web app); Row Level Security in supabase/schema.sql protects the data.
// NEVER put the service_role / secret key here — this repository is public.
// Leave both empty to run the game fully offline.
window.MOCHI_CONFIG = {
  supabaseUrl: "https://kemzbcgmxvieanymptdm.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtlbXpiY2dteHZpZWFueW1wdGRtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMjMyODcsImV4cCI6MjExMTY5OTI4N30.8DS4XvlJtlh2zabLHwPa8oTLpEu16MG_AavbnELrmVw"
};
