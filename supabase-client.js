(() => {
  if (typeof window.getSupabaseClient === "function") return;
  let clientPromise;

  function loadSupabaseSdk() {
    if (window.supabase?.createClient) return Promise.resolve();

    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Could not load Supabase client."));
      document.head.appendChild(script);
    });
  }

  window.getSupabaseClient = function getSupabaseClient() {
    if (!clientPromise) {
      clientPromise = (async () => {
        const response = await fetch("/api/supabase-config", {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Supabase configuration is unavailable.");

        const config = await response.json();
        if (typeof config.url !== "string" || typeof config.publishableKey !== "string") {
          throw new Error("Supabase configuration is invalid.");
        }

        window.supabaseEmailRedirectTo =
          typeof config.emailRedirectTo === "string" && config.emailRedirectTo
            ? config.emailRedirectTo
            : `${window.location.origin}/auth/callback`;
        await loadSupabaseSdk();
        const client = window.supabase.createClient(config.url, config.publishableKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        });
        window.supabaseClient = client;
        return client;
      })();
    }
    return clientPromise;
  };

  window.toSofiaISOString = function toSofiaISOString(dateValue, timeValue) {
    const [year, month, day] = dateValue.split("-").map(Number);
    const [hour, minute] = timeValue.split(":").map(Number);
    const targetWallTime = Date.UTC(year, month - 1, day, hour, minute);
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Sofia",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    let utcGuess = targetWallTime;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = Object.fromEntries(
        formatter.formatToParts(new Date(utcGuess)).map(({ type, value }) => [type, value]),
      );
      const displayedWallTime = Date.UTC(
        Number(parts.year),
        Number(parts.month) - 1,
        Number(parts.day),
        Number(parts.hour),
        Number(parts.minute),
      );
      utcGuess += targetWallTime - displayedWallTime;
    }

    return new Date(utcGuess).toISOString();
  };

  window.getSafeAuthErrorMessage = function getSafeAuthErrorMessage(error) {
    const code = String(error?.code || "").toLowerCase();
    if (code === "invalid_credentials" || code === "invalid_grant") {
      return "Имейлът или паролата са неправилни.";
    }
    if (code === "email_not_confirmed") {
      return "Потвърдете имейл адреса си от писмото, което ви изпратихме.";
    }
    if (code === "weak_password") {
      return "Изберете по-силна парола с поне 8 символа.";
    }
    if (code === "over_email_send_rate_limit" || error?.status === 429) {
      return "Твърде много опити. Изчакайте и опитайте отново.";
    }
    return "Възникна временна грешка. Проверете връзката и опитайте отново.";
  };

  window.getSupabaseAdminStatus = async function getSupabaseAdminStatus(client, userId) {
    if (!userId) return false;
    const { data, error } = await client
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (error) throw error;
    return data?.role === "admin";
  };
})();
