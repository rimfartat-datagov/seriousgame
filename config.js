// Fill these two values from your Supabase project (Project settings > API).
// The anon key is public by design; row-level security in supabase/schema.sql protects the data.
// Leave them empty and the game still works, with scores saved on each player's device only.
window.DATA_OFFICE_CONFIG = {
  // Google Sheets leaderboard: paste the web app URL from google-sheets/Code.gs (ends in /exec).
  sheetsUrl: "",
  // Or Supabase:
  supabaseUrl: "https://bycjonjqbprrlwftqmsr.supabase.co",
  supabaseAnonKey: "sb_publishable_liS-J3Zh1BwffWDNQ1dZug_QDFx54hZ",
  // Set to true once the send-results edge function and Resend are deployed.
  emailEnabled: false
};
