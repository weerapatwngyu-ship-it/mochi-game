// Online layer: accounts, cloud save, real-time duels and the leaderboard, on Supabase.
// No UI here — app.js calls these functions. If Supabase isn't configured or can't load,
// Online.enabled is false and the game keeps working offline.
(() => {
  "use strict";
  const cfg = window.MOCHI_CONFIG || {};
  const lib = window.supabase;
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && lib && lib.createClient);
  const sb = enabled ? lib.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  }) : null;

  let user = null, offset = 0, saveTimer = null, providerList = null;
  const listeners = new Set();
  const emit = () => listeners.forEach(f => { try { f(user); } catch (e) { console.error(e); } });
  const must = ({ data, error }) => { if (error) throw error; return data; };

  async function measureOffset() {
    try {
      const t0 = Date.now();
      const iso = must(await sb.rpc("server_now"));
      const t1 = Date.now();
      offset = new Date(iso).getTime() - (t0 + t1) / 2;
    } catch (e) { console.warn("clock sync failed", e); }
  }

  let authHooked = false;
  const Online = {
    enabled,
    get user() { return user; },
    get isGuest() { return !!(user && user.is_anonymous); },
    get savePending() { return !!saveTimer; },
    onAuth(f) { listeners.add(f); return () => listeners.delete(f); },
    now: () => Date.now() + offset,            // server clock, estimated

    // Picks up the sign-in this device already has. Playing needs a real account (Google or email):
    // there are no guest accounts any more, and an old guest sign-in left on a device is dropped.
    async init() {
      if (!enabled) return null;
      if (!authHooked) { authHooked = true; sb.auth.onAuthStateChange((_e, session) => { user = session && !session.user.is_anonymous ? session.user : null; emit(); }); }
      let { data: { session } } = await sb.auth.getSession();
      if (session && session.user.is_anonymous) { await sb.auth.signOut({ scope: "local" }).catch(() => {}); session = null; }
      user = session ? session.user : null;
      if (user) measureOffset();   // duels need it; don't hold up the start for it
      emit();
      return user;
    },

    // ---------- profile ----------
    async profile() {
      if (!user) return null;
      return must(await sb.from("profiles").select("display_name,country").eq("id", user.id).maybeSingle());
    },
    async setProfile(display_name, country) {
      must(await sb.from("profiles").update({ display_name, country }).eq("id", user.id));
    },

    // ---------- email account (play on several devices) ----------
    async linkEmail(email) {   // turns the guest account into a real one; Supabase emails a confirmation link
      must(await sb.auth.updateUser({ email }, { emailRedirectTo: location.origin + location.pathname }));
    },
    async loginEmail(email) {  // on another device: magic link to an existing account
      must(await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } }));
    },
    async emailSignIn(email) {  // welcome screen: one link signs in, creating the account if it's new
      must(await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } }));
    },
    // After the player confirms in their email (maybe on another device), the session here still says "guest":
    // a fresh token from the server carries the confirmed email.
    async refreshUser() {
      if (!user) return null;
      const { data, error } = await sb.auth.refreshSession();
      if (!error && data && data.user) { user = data.user; emit(); }
      return user;
    },
    // Social sign-in (Google, X, ...). Which ones are switched on comes from the project's public auth settings,
    // so a button only appears once its provider is set up in Supabase.
    async providers() {
      if (!enabled) return [];
      if (!providerList) providerList = fetch(cfg.supabaseUrl + "/auth/v1/settings", { headers: { apikey: cfg.supabaseAnonKey } })
        .then(r => r.json()).then(s => Object.keys(s.external || {}).filter(k => s.external[k] && !["email", "phone", "anonymous_users"].includes(k)))
        .catch(() => []);
      return providerList;
    },
    // Leaves this page for the provider and comes back signed in. The progress on this device is kept:
    // at start-up the newer of this device's save and the account's cloud save wins.
    async signInWith(provider) {
      must(await sb.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } }));
    },
    async signOut() { await sb.auth.signOut(); user = null; emit(); },

    // ---------- cloud save ----------
    async loadSave() {
      if (!user) return null;
      return must(await sb.from("saves").select("data,updated_at").eq("user_id", user.id).maybeSingle());
    },
    pushSave(data, now = false) {   // debounced: at most one upload every 3 s (now = upload right away)
      if (!user) return;
      clearTimeout(saveTimer);
      const up = async () => {
        saveTimer = null;
        const { error } = await sb.from("saves").upsert({ user_id: user.id, data, updated_at: new Date().toISOString() });
        if (error) console.warn("cloud save failed", error);
      };
      if (now) return up();
      saveTimer = setTimeout(up, 3000);
    },

    // ---------- duels ----------
    async findMatch(lang) { return must(await sb.rpc("find_match", { p_lang: lang })); },
    async getMatch(id) { return must(await sb.from("matches").select("*").eq("id", id).single()); },
    async submit(id, q, choice) { return must(await sb.rpc("submit_answer", { p_match: id, p_q: q, p_choice: choice })); },
    async tick(id) { const { error } = await sb.rpc("tick_match", { p_match: id }); if (error) console.warn(error); },
    async leave(id) { const { error } = await sb.rpc("leave_match", { p_match: id }); if (error) console.warn(error); },
    async answers(id, q) { return must(await sb.from("match_answers").select("*").eq("match_id", id).eq("q", q)); },
    async player(uid, lang) {
      const p = must(await sb.from("profiles").select("display_name,country").eq("id", uid).maybeSingle());
      const r = must(await sb.from("ratings").select("rating").eq("user_id", uid).eq("lang", lang).maybeSingle());
      return { name: p ? p.display_name : "ผู้เล่น", flag: p ? p.country : "TH", rating: r ? r.rating : 1000 };
    },
    async myRating(lang) {
      if (!user) return null;
      const r = must(await sb.from("ratings").select("rating,wins,losses,draws").eq("user_id", user.id).eq("lang", lang).maybeSingle());
      return r;
    },
    // Live updates for one match: realtime push, plus a slow poll as a safety net.
    watchMatch(id, onChange) {
      let last = "";
      const deliver = m => { const k = JSON.stringify(m); if (k !== last) { last = k; onChange(m); } };
      const ch = sb.channel("match-" + id)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "matches", filter: "id=eq." + id }, p => deliver(p.new))
        .subscribe();
      const poll = setInterval(async () => { try { deliver(await Online.getMatch(id)); } catch (e) { /* offline blip */ } }, 1500);
      return () => { clearInterval(poll); sb.removeChannel(ch); };
    },

    // ---------- rooms: casual / ranked · 1v1, 2v2, 4v4, 4-player free-for-all (supabase/migration-002) ----------
    async findRoom(lang, mode, format) { return must(await sb.rpc("find_room", { p_lang: lang, p_mode: mode, p_format: format })); },
    async tickRoom(id) { return must(await sb.rpc("tick_room", { p_room: id })); },
    async submitRoom(id, q, choice) { return must(await sb.rpc("submit_room_answer", { p_room: id, p_q: q, p_choice: choice })); },
    async leaveRoom(id) { const { error } = await sb.rpc("leave_room", { p_room: id }); if (error) console.warn(error); },
    async roomAnswers(id, q) { return must(await sb.from("room_answers").select("*").eq("room_id", id).eq("q", q)); },
    async getRoom(id) {
      const [r, p] = await Promise.all([
        sb.from("rooms").select("*").eq("id", id).single(),
        sb.from("room_players").select("*").eq("room_id", id).order("slot")
      ]);
      return { room: must(r), players: must(p) };
    },
    // Live room + seats: realtime push, plus a poll as a safety net. onChange({room, players}).
    watchRoom(id, onChange) {
      let last = "", busy = false;
      const pull = async () => {
        if (busy) return; busy = true;
        try { const s = await Online.getRoom(id); const k = JSON.stringify(s); if (k !== last) { last = k; onChange(s); } }
        catch (e) { /* offline blip */ } finally { busy = false; }
      };
      const ch = sb.channel("room-" + id)
        .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: "id=eq." + id }, pull)
        .on("postgres_changes", { event: "*", schema: "public", table: "room_players", filter: "room_id=eq." + id }, pull)
        .subscribe();
      const poll = setInterval(pull, 1500);
      pull();
      return { stop() { clearInterval(poll); sb.removeChannel(ch); }, pull };
    },

    // ---------- leaderboard ----------
    async leaderboard(lang, country) {
      let q = sb.from("ratings").select("rating,wins,losses,user_id,profiles!inner(display_name,country)").eq("lang", lang).order("rating", { ascending: false }).limit(50);
      if (country) q = q.eq("profiles.country", country);
      return must(await q).map(r => ({ id: r.user_id, rating: r.rating, name: r.profiles.display_name, flag: r.profiles.country }));
    },
    async myRank(lang) { return must(await sb.rpc("my_rank", { p_lang: lang })); }
  };
  window.Online = Online;
})();
