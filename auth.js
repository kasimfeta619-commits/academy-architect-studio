(() => {
  const container = document.getElementById("navAuthContainer");
  if (!container) return;

  const render = async (user) => {
    if (!user) {
      container.innerHTML = '<a href="login.html" class="btn-login" data-key="nav-login">Login</a>';
      return;
    }

    let isAdmin = false;
    try {
      const client = await window.getSupabaseClient();
      isAdmin = await window.getSupabaseAdminStatus(client, user.id);
    } catch (error) {
      console.error("Could not verify the account role.", error);
    }

    const lang = localStorage.getItem("siteLang") || "bg";
    const labelKey = isAdmin ? "nav-admin" : "nav-profile";
    const dictionaries = typeof translations !== "undefined" ? translations : window.translations;
    const label = dictionaries?.[lang]?.[labelKey] || (isAdmin ? "Админ" : "Профил");
    const link = document.createElement("a");
    link.href = isAdmin ? "admin.html" : "login.html";
    link.className = "user-profile-nav";
    link.textContent = label;
    link.setAttribute("aria-label", label);
    container.replaceChildren(link);
  };

  const ensureClientScript = () => {
    if (typeof window.getSupabaseClient === "function") return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "supabase-client.js";
      script.onload = resolve;
      script.onerror = () => reject(new Error("Could not load Supabase client."));
      document.head.appendChild(script);
    });
  };

  window.refreshSiteAuthUI = async () => {
    await ensureClientScript();
    const client = await window.getSupabaseClient();
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    await render(data.session?.user || null);
  };

  (async () => {
    try {
      await ensureClientScript();
      const client = await window.getSupabaseClient();
      client.auth.onAuthStateChange((_event, session) => {
        void render(session?.user || null);
      });
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      await render(data.session?.user || null);
    } catch (error) {
      console.error("Could not initialize sign-in state.", error);
      container.innerHTML = '<a href="login.html" class="btn-login" data-key="nav-login">Login</a>';
    }
  })();
})();
