module.exports = function supabaseConfig(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (!url || !publishableKey) {
    response.status(503).json({ error: "Supabase is not configured." });
    return;
  }

  const protocol = request.headers["x-forwarded-proto"] || "https";
  const origin = request.headers.host ? `${protocol}://${request.headers.host}` : "";
  const emailRedirectTo =
    process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || `${origin}/auth/callback`;

  response.status(200).json({ url, publishableKey, emailRedirectTo });
};
