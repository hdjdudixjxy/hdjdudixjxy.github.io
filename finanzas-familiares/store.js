import { cloudConfig } from './config.js?v=3';
import { monthKey, today } from './model.js?v=3';

const CONFIG_KEY = 'saldo-claro:public-cloud-config';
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

export function savedCloudConfig() {
  if (validCloudConfig(cloudConfig)) return cloudConfig;
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY));
    return validCloudConfig(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function saveCloudConfig(url, key) {
  const config = { url: url.trim().replace(/\/$/, ''), key: key.trim() };
  if (!validCloudConfig(config)) throw new Error('Usa la URL del proyecto en supabase.co y su clave publicable o anon.');
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(config)); } catch { /* Config still works in this tab. */ }
  return config;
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

export async function cloudStore(config) {
  const createClient = await loadSdk();
  const client = createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false } });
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
    async signIn(email, password) {
      return checked(await client.auth.signInWithPassword({ email, password })).user;
    },
    async signOut() {
      try { await client.auth.signOut({ scope: 'local' }); } finally {
        await client.removeAllChannels();
        client.auth.stopAutoRefresh();
      }
    },
    onSignedOut(callback) {
      const { data } = client.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') callback(); });
      return () => data.subscription.unsubscribe();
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
    async household(name, profile) { return checked(await client.rpc('sc_create_household', { space_name: name, profile_name: profile })); },
    async join(code, profile) { return checked(await client.rpc('sc_join_household', { invite_code: code, profile_name: profile })); },
    async invite(email) { return checked(await client.rpc('sc_create_invite', { recipient_email: email })); },
    async profile(name) { checked(await client.rpc('sc_update_profile', { profile_name: name })); },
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

function sampleDate(offset, day) {
  const [year, month] = today().split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 - offset, day));
  return date.toISOString().slice(0, 10);
}

export function demoStore() {
  const year = today().slice(0, 4);
  const household = { id: 'example', owner_id: 'alex', name: 'Hogar de ejemplo' };
  const members = [{ user_id: 'alex', display_name: 'Alex' }, { user_id: 'dani', display_name: 'Dani' }];
  const goal = { id: 'goal-example', source_key: 'demo:goal', name: 'Fondo de emergencia', starts_on: `${year}-01-01`, target_on: `${year}-12-31`, target_cents: 1_200_000 };
  const project = { id: 'project-example', source_key: 'demo:project', name: 'Taller creativo', note: 'Producción y venta de artículos personalizados.' };
  const [budgetYear, budgetMonth] = today().split('-').map(Number);
  const budgets = [
    { id: 'budget-food', month: `${monthKey(budgetYear, budgetMonth)}-01`, category: 'alimentacion', limit_cents: 75_000 },
    { id: 'budget-home', month: `${monthKey(budgetYear, budgetMonth)}-01`, category: 'hogar', limit_cents: 45_000 },
  ];
  let index = 0;
  function example(values) {
    const id = `sample-${++index}`;
    return { id, source_key: `demo:${id}`, version: 1, recorded_by: 'alex', person_id: 'alex', method: 'card', instrument: 'Interbank', source_meta: {}, voided: false, ...values };
  }
  const moves = [];
  const wages = [380000, 340000, 370000, 310000, 325000, 290000];
  for (let offset = 0; offset < wages.length; offset++) {
    const food = [38450, 40600, 29750, 42000, 29000, 31700][offset];
    const rent = [132000, 145000, 129000, 148400, 136100, 115000][offset];
    moves.push(example({ happened_on: sampleDate(offset, 1), kind: 'income', category: 'ingresos', subcategory: 'Sueldo', concept: 'Ingreso mensual', amount_cents: wages[offset], method: 'bank', instrument: 'BCP Ahorros' }));
    moves.push(example({ happened_on: sampleDate(offset, 1), kind: 'expense', category: 'vivienda', subcategory: 'Alquiler', concept: 'Alquiler del hogar', amount_cents: rent, method: 'bank', instrument: 'BCP Ahorros', person_id: null }));
    moves.push(example({ happened_on: sampleDate(offset, 2), kind: 'expense', category: 'alimentacion', subcategory: 'Supermercado y mercado', concept: 'Compra de alimentos', amount_cents: food, person_id: 'dani' }));
    moves.push(example({ happened_on: sampleDate(offset, 2), kind: 'expense', category: 'transporte', subcategory: 'Taxi y aplicaciones', concept: 'Movilidad y traslados', amount_cents: 21050 + offset * 3100, method: 'wallet', instrument: 'Yape' }));
    moves.push(example({ happened_on: sampleDate(offset, 2), kind: 'saving_in', category: 'ahorro', subcategory: 'Aporte', goal_id: goal.id, concept: 'Aporte familiar', amount_cents: 53000 + offset * 2500, method: 'bank', instrument: 'BCP Ahorros', person_id: null }));
  }
  moves.push(example({ happened_on: sampleDate(2, 15), kind: 'investment_capital', category: 'inversion', subcategory: 'Equipo y activos', project_id: project.id, concept: 'Equipo del taller', amount_cents: 87000 }));
  moves.push(example({ happened_on: sampleDate(0, 1), kind: 'investment_income', category: 'inversion', subcategory: 'Ventas y ganancias', project_id: project.id, concept: 'Venta del taller', amount_cents: 32000, method: 'wallet', instrument: 'Plin' }));
  moves.push(example({ happened_on: sampleDate(0, 1), kind: 'investment_cost', category: 'inversion', subcategory: 'Materiales y operación', project_id: project.id, concept: 'Materiales', amount_cents: 8800 }));
  moves.push(example({ happened_on: sampleDate(0, 2), kind: 'expense', category: 'hogar', subcategory: 'Limpieza y organización', concept: 'Limpieza del hogar', amount_cents: 7900 }));
  moves.push(example({ happened_on: null, kind: 'expense', category: 'otros', concept: 'Gasto de ejemplo por revisar', amount_cents: 4500, method: 'unknown', instrument: null, review_state: 'pending' }));
  const data = { household, members, goals: [goal], projects: [project], budgets, moves };
  const revisions = [];
  return {
    mode: 'demo',
    async load() { return structuredClone(data); },
    async history(_householdId, moveId) { return revisions.filter(revision => revision.move_id === moveId).slice().reverse(); },
    async save(table, _householdId, fields, current = null) {
      const old = current ? data[table].find(row => row.id === current.id) : null;
      const row = old ? { ...old, ...fields, version: old.version + 1 } : { id: crypto.randomUUID(), source_key: `demo:${crypto.randomUUID()}`, version: 1, recorded_by: 'alex', ...fields };
      const action = !old ? 'created' : old.voided === row.voided ? 'edited' : row.voided ? 'voided' : 'restored';
      if (old) data[table][data[table].indexOf(old)] = row;
      else data[table].push(row);
      if (table === 'moves') revisions.push({ move_id: row.id, changed_at: new Date().toISOString(), changed_by: 'alex', previous: old, current: row, action });
      return row;
    },
  };
}
