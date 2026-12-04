import { cloudConfig } from './config.js?v=5';

const SDK_URLS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/dist/umd/supabase.js',
  'https://unpkg.com/@supabase/supabase-js@2.89.0/dist/umd/supabase.js',
];
let sdkLoad;

export function validCloudConfig(config) {
  if (!config || typeof config.url !== 'string' || typeof config.key !== 'string') return false;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(config.url)) return false;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.key)) return true;
  try {
    const parts = config.key.split('.');
    if (parts.length !== 3) return false;
    const claims = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return claims.role === 'anon';
  } catch {
    return false;
  }
}

export function projectConfig() {
  return validCloudConfig(cloudConfig) ? cloudConfig : null;
}

function sessionKey(config) {
  return `saldo-claro:${new URL(config.url).hostname}:session`;
}

export function hasSavedSession(config) {
  try { return Boolean(window.localStorage.getItem(sessionKey(config))); }
  catch { return false; }
}

function fetchSdk(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const error = new Error('No se pudo cargar la conexión a Supabase. Comprueba tu acceso a internet y vuelve a intentarlo.');
    script.src = url;
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    const failed = () => {
      clearTimeout(timeout);
      script.remove();
      reject(error);
    };
    const timeout = setTimeout(failed, 10_000);
    script.onload = () => {
      clearTimeout(timeout);
      if (window.supabase?.createClient) resolve(window.supabase.createClient);
      else failed();
    };
    script.onerror = failed;
    document.head.append(script);
  });
}

function loadSdk() {
  if (!sdkLoad) sdkLoad = fetchSdk(SDK_URLS[0]).catch(() => fetchSdk(SDK_URLS[1])).catch(error => { sdkLoad = null; throw error; });
  return sdkLoad;
}

function checked(result) {
  if (result.error) throw result.error;
  return result.data;
}

export async function cloudStore(config, { handleCallback = false } = {}) {
  const createClient = await loadSdk();
  const storageKey = sessionKey(config);
  const client = createClient(config.url, config.key, {
    auth: { storageKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: handleCallback, flowType: 'implicit' },
  });
  const tables = { goals: 'sc_goals', projects: 'sc_projects', budgets: 'sc_budgets', moves: 'sc_moves' };

  async function allRows(table, householdId, order = 'id') {
    const rows = [];
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const page = checked(await client.from(table).select('*').eq('household_id', householdId).order(order).range(offset, offset + pageSize - 1));
      rows.push(...page);
      if (page.length < pageSize) return rows;
    }
  }

  return {
    mode: 'cloud',
    async sendLink(email) {
      checked(await client.auth.signInWithOtp({ email, options: { emailRedirectTo: config.redirect, shouldCreateUser: true } }));
    },
    async currentUser() {
      if (!checked(await client.auth.getSession()).session) return null;
      return checked(await client.auth.getUser()).user;
    },
    async signIn(email, password) {
      return checked(await client.auth.signInWithPassword({ email, password })).user;
    },
    async changePassword(password) { checked(await client.auth.updateUser({ password })); },
    async signOut() {
      try { checked(await client.auth.signOut({ scope: 'local' })); }
      catch {
        // Clear this browser even if Supabase cannot revoke the session while offline.
        window.localStorage.removeItem(storageKey);
      }
    },
    onSignedOut(callback) {
      const { data } = client.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') callback(); });
      const onStorage = event => {
        if (event.key === storageKey && event.newValue === null) callback();
      };
      window.addEventListener('storage', onStorage);
      return () => {
        data.subscription.unsubscribe();
        window.removeEventListener('storage', onStorage);
      };
    },
    async load(userId) {
      const own = checked(await client.from('sc_members').select('*').eq('user_id', userId).maybeSingle());
      if (!own) return null;
      const id = own.household_id;
      const [household, members, moves, goals, projects, budgets] = await Promise.all([
        client.from('sc_households').select('*').eq('id', id).single().then(checked),
        allRows('sc_members', id, 'joined_at'), allRows('sc_moves', id), allRows('sc_goals', id), allRows('sc_projects', id), allRows('sc_budgets', id),
      ]);
      return { household, members, moves, goals, projects, budgets };
    },
    async activate() { return checked(await client.rpc('sc_activate_household')); },
    async join(code) { return checked(await client.rpc('sc_join_household', { invite_code: code })); },
    async invite(email) { return checked(await client.rpc('sc_create_invite', { recipient_email: email })); },
    async save(table, householdId, fields, current = null) {
      const resource = client.from(tables[table]);
      if (!current) return checked(await resource.insert({ ...fields, household_id: householdId }).select('id').single());
      let query = resource.update(fields).eq('household_id', householdId).eq('id', current.id);
      if (table === 'moves') query = query.eq('version', current.version);
      const row = checked(await query.select('id').maybeSingle());
      if (!row) throw new Error('El registro cambió en otro dispositivo. Actualiza la vista y vuelve a abrirlo.');
      return row;
    },
    async history(householdId, moveId) {
      return checked(await client.from('sc_revisions').select('*').eq('household_id', householdId).eq('move_id', moveId).order('id', { ascending: false }).limit(100));
    },
    async importHistory(payload) { return checked(await client.rpc('sc_import_history', { payload })); },
    watch(householdId, onChange, onStatus) {
      const channel = client.channel(`saldo-claro:${householdId}`);
      for (const table of [...Object.values(tables), 'sc_members']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` }, onChange);
      }
      channel.subscribe(status => onStatus(status === 'SUBSCRIBED'));
      return () => { void client.removeChannel(channel); };
    },
  };
}
