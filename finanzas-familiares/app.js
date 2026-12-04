import { currency, today, goalProgress, parseMoney, filterRows } from './model.js?v=5';
import { cloudStore, hasSavedSession, projectConfig } from './store.js?v=6';
import { escape as h, layout, entry, navigation, summaryPage, movementPage, movementResults, goalPage,
  investmentPage, budgetPage, settingsPage, personName } from './views.js?v=6';
import { moveForm, adaptMove, readMove, goalForm, readGoal, projectForm, readProject, budgetForm, readBudget,
  confirmVoid, formFooter } from './forms.js?v=6';
import { readImport, importStats, exportCsv, exportBackup } from './files.js?v=6';

const root = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#notifications');
const newFilters = (period = 'all') => ({ period, query: '', kind: '', flow: '', category: '', subcategory: '', method: '', instrument: '', person: '', project: '', review: '', voided: false });
const state = {
  config: projectConfig(), store: null, user: null, data: null, view: 'summary', mode: null, live: false, syncError: false,
  filters: newFilters(), page: 1, budgetMonth: today().slice(0, 7), scenarios: {},
};
const views = { summary: summaryPage, movements: movementPage, goals: goalPage, investments: investmentPage, budgets: budgetPage, settings: settingsPage };
let currentModal = {};
let toastTimer;
let loadSequence = 0;
let stopWatching;
let stopAuth;
let refreshTimer;
let storePromise;

function getStore(options) {
  if (!storePromise) {
    storePromise = cloudStore(state.config, options).catch(error => {
      storePromise = null;
      throw error;
    });
  }
  return storePromise;
}

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 5200);
}

function friendly(error) {
  if (['PGRST205', 'PGRST202', '42P01'].includes(error?.code)) return 'Falta instalar el esquema de Saldo Claro en el proyecto de Supabase.';
  if (error?.code === '23505') return 'Ya existe un registro con esos datos. Actualiza la vista antes de continuar.';
  if (error?.code === '23514') return 'Hay un dato que no cumple las reglas del formulario. Revisa la fecha, la categoría y el medio.';
  if (error?.code === '42501') return 'La cuenta no tiene permiso para esta operación.';
  if (error?.code === 'invalid_credentials') return 'Revisa el correo electrónico y la contraseña.';
  if (error?.code === 'email_not_confirmed') return 'La cuenta necesita confirmar su correo electrónico.';
  if (error?.code === 'over_email_send_rate_limit') return 'Espera un momento antes de pedir otro enlace.';
  if (['session_not_found', 'refresh_token_not_found', 'refresh_token_already_used'].includes(error?.code)) return 'La sesión venció. Vuelve a iniciar sesión.';
  if (error?.name === 'AuthRetryableFetchError') return 'Revisa tu conexión y vuelve a intentarlo.';
  return error?.message || 'No se pudo completar la operación. Vuelve a intentarlo.';
}

function visibleRows() { return filterRows(state.data.moves, state.filters); }

function renderMovements() {
  const container = root.querySelector('#movement-results');
  if (container) container.innerHTML = movementResults(state.data, visibleRows(), state.page);
}

function updateScenario(input) {
  const goal = state.data?.goals.find(row => row.id === input.dataset.scenario);
  const target = input.closest('.scenario').querySelector('output');
  if (!goal || !target) return;
  const p = goalProgress(goal, state.data.moves);
  const amount = parseMoney(input.value);
  if (!input.value.trim()) target.textContent = p.available ? 'Ingresa un aporte mensual para estimar el cierre.' : 'El período de la meta terminó.';
  else if (amount === null) target.textContent = 'Usa un monto con hasta dos decimales.';
  else {
    const estimated = p.saved + amount * p.available;
    const difference = p.target - estimated;
    target.textContent = `${currency(estimated)} al cierre · ${difference > 0 ? `Faltarían ${currency(difference)}` : 'Meta cubierta'}`;
  }
}

function renderContent() {
  const page = root.querySelector('#main');
  if (!page) return;
  page.innerHTML = views[state.view](state);
  if (state.view === 'movements') renderMovements();
  if (state.view === 'goals') page.querySelectorAll('[data-scenario]').forEach(updateScenario);
}

function renderRoot() {
  if (!state.data) {
    root.innerHTML = entry(!!state.config, state.user);
    return;
  }
  root.innerHTML = layout(state);
  renderContent();
}

function updateLiveStatus() {
  const element = root.querySelector('.topbar-left .status');
  if (element && state.mode === 'cloud') element.innerHTML = `<i class="status-dot${state.live && !state.syncError ? ' live' : ''}"></i>${state.syncError ? 'Revisar conexión' : state.live ? 'En sincronía' : 'Conectado'}`;
}

function navigate(view) {
  if (!Object.hasOwn(navigation, view)) return;
  if (dialog.open) dialog.close();
  state.view = view;
  renderRoot();
  root.querySelector('#main')?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function goToMovements(filters = {}) {
  state.filters = { ...newFilters(state.filters.period), ...filters };
  state.page = 1;
  navigate('movements');
}

function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { if (state.data && state.mode === 'cloud') void refreshData(); }, 350);
}

async function refreshData({ rebuild = false, onboarding = false } = {}) {
  const ticket = ++loadSequence;
  const { store, user } = state;
  if (!store || !user) return false;
  try {
    const data = await store.load(user.id);
    if (ticket !== loadSequence) return false;
    const switched = data?.household.id !== state.data?.household.id;
    state.data = data;
    state.syncError = false;
    if (switched) {
      stopWatching?.();
      stopWatching = null;
      if (data && store.mode === 'cloud') {
        stopWatching = store.watch(data.household.id, scheduleRefresh, status => {
          if (state.store !== store) return;
          state.live = status;
          updateLiveStatus();
        });
      }
    }
    if (switched || rebuild || !data) renderRoot();
    else {
      const focused = document.activeElement;
      const searched = focused?.matches('[data-search]');
      const selection = searched ? [focused.selectionStart, focused.selectionEnd] : null;
      renderContent();
      if (searched && !dialog.open) {
        const input = root.querySelector('[data-search]');
        input?.focus({ preventScroll: true });
        if (input && selection[0] !== null) input.setSelectionRange(...selection);
      }
      updateLiveStatus();
    }
    return true;
  } catch (error) {
    if (ticket !== loadSequence) return false;
    if (onboarding) throw error;
    state.syncError = true;
    updateLiveStatus();
    return false;
  }
}

function clearSession(progress = '') {
  ++loadSequence;
  stopWatching?.();
  stopWatching = null;
  stopAuth?.();
  stopAuth = null;
  clearTimeout(refreshTimer);
  Object.assign(state, { store: null, user: null, data: null, mode: null, view: 'summary', live: false, syncError: false, filters: newFilters(), scenarios: {}, page: 1 });
  if (dialog.open) dialog.close();
  if (progress) root.innerHTML = entry(!!state.config, null, progress);
  else renderRoot();
}

async function exit() {
  const store = state.store;
  if (!store) return;
  clearSession('Cerrando sesión…');
  try { await store.signOut(); }
  catch {
    window.location.reload();
    return;
  }
  renderRoot();
}

function modal(title, body, context = {}) {
  currentModal = context;
  dialog.innerHTML = `<div class="dialog-header"><h2 id="dialog-title">${h(title)}</h2><button class="icon-button" aria-label="Cerrar" data-action="close-dialog">×</button></div><div class="dialog-inner">${body}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function openMove(row = null, preset = {}) {
  modal(row ? 'Detalle del movimiento' : 'Nuevo movimiento', moveForm(state.data, state.user, row, preset), { row });
  adaptMove(dialog.querySelector('#move-form'), state.data);
}

function formMessage(form, value, tone = 'error') {
  const message = form?.querySelector('[data-form-message]');
  if (message) {
    message.textContent = value;
    message.className = `notice ${tone} dialog-state`;
  } else if (value) notify(value);
}

async function runForm(form, operation) {
  const submit = form.querySelector('button[type="submit"], button:not([type])');
  if (submit?.disabled) return;
  if (submit) submit.disabled = true;
  formMessage(form, '');
  try { await operation(); }
  catch (error) { if (form.isConnected) formMessage(form, friendly(error)); }
  finally { if (submit && form.isConnected) submit.disabled = false; }
}

async function saveRecord(form, table, fields, row, message) {
  await state.store.save(table, state.data.household.id, fields, row);
  if (form.isConnected && dialog.open) dialog.close();
  const ok = await refreshData();
  notify(ok ? message : 'Se guardó el cambio. Actualiza la vista para comprobarlo.');
}

async function openHousehold(store, user) {
  Object.assign(state, { mode: 'cloud', store, user });
  stopAuth = store.onSignedOut(clearSession);
  try {
    await store.activate();
    await refreshData({ rebuild: true, onboarding: true });
  } catch (error) {
    stopAuth?.();
    stopAuth = null;
    Object.assign(state, { mode: null, store: null, user: null, data: null });
    throw error;
  }
}

async function signIn(form) {
  const fields = new FormData(form);
  const store = await getStore();
  try {
    const user = await store.signIn(String(fields.get('email')).trim(), String(fields.get('password')));
    await openHousehold(store, user);
  } finally {
    form.elements.password.value = '';
  }
}

async function start() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const linkError = params.has('error') || params.has('error_code');
  const hasCallback = params.has('access_token') || linkError;
  const savedSession = state.config && hasSavedSession(state.config);
  if (!state.config || (!hasCallback && !savedSession)) {
    renderRoot();
    return;
  }

  root.innerHTML = entry(true, null, 'Abriendo tu hogar…');
  const pageUrl = window.location.pathname + window.location.search;
  try {
    const store = linkError && !savedSession ? null : await getStore({ handleCallback: hasCallback && !linkError });
    const user = await store?.currentUser();
    if (user) await openHousehold(store, user);
    else if (hasCallback) {
      throw new Error('El enlace ya no está disponible. Pide uno nuevo para iniciar sesión.');
    } else renderRoot();
  } catch (error) {
    renderRoot();
    formMessage(root.querySelector('#sign-in-link-form'), friendly(error));
  } finally {
    if (hasCallback) window.history.replaceState(window.history.state, '', pageUrl);
  }
}

function find(table, id) { return state.data?.[table].find(row => row.id === id); }

async function showHistory(button) {
  const panel = dialog.querySelector('[data-history-result]');
  if (!panel) return;
  button.disabled = true;
  panel.textContent = 'Consultando cambios…';
  try {
    const rows = await state.store.history(state.data.household.id, button.dataset.id);
    const actionNames = { created: 'Registro creado', edited: 'Registro editado', voided: 'Registro anulado', restored: 'Registro restaurado' };
    const when = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' });
    const changes = {
      concept: 'concepto', happened_on: 'fecha', kind: 'tipo', category: 'categoría', subcategory: 'subcategoría', amount_cents: 'monto',
      method: 'medio', instrument: 'cuenta', destination: 'destino', goal_id: 'meta', project_id: 'inversión', person_id: 'persona',
      note: 'descripción', merchant: 'comercio', review_state: 'revisión', is_aggregate: 'agrupación',
    };
    panel.innerHTML = rows.length ? `<ul class="clean-list">${rows.map(row => {
      const fields = row.previous ? Object.keys(changes).filter(key => row.previous[key] !== row.current[key]).map(key => changes[key]) : [];
      const amounts = row.previous && row.previous.amount_cents !== row.current.amount_cents ? ` · ${currency(row.previous.amount_cents)} a ${currency(row.current.amount_cents)}` : '';
      return `<li class="record-line"><div><strong>${h(actionNames[row.action] || row.action)}</strong><br><small>${h(personName(state.data, row.changed_by))}${fields.length ? ` · ${h(fields.join(', '))}` : ''}${h(amounts)}</small></div><small>${h(when.format(new Date(row.changed_at)))}</small></li>`;
    }).join('')}</ul>` : '<p class="hint">El historial de cambios aparecerá aquí.</p>';
  } catch (error) { panel.textContent = friendly(error); }
  finally { if (button.isConnected) button.disabled = false; }
}

function openImport() {
  modal('Importar historial', `<form id="import-form"><label class="field">Archivo de historial o respaldo<input name="file" type="file" accept=".json,application/json" required></label><div class="dialog-state" data-import-preview><p class="hint">Selecciona el archivo para comprobar el total antes de guardar.</p></div>${formFooter('Importar al hogar')}</form>`);
  dialog.querySelector('button[type="submit"]').disabled = true;
}

async function previewImport(input) {
  const form = input.form;
  const submit = form.querySelector('button[type="submit"]');
  const preview = form.querySelector('[data-import-preview]');
  const file = input.files[0];
  submit.disabled = true;
  currentModal.payload = null;
  formMessage(form, '');
  preview.textContent = file ? 'Preparando vista previa…' : 'Selecciona el archivo de historial.';
  if (!file) return;
  try {
    const payload = await readImport(file);
    if (!input.isConnected || input.files[0] !== file) return;
    currentModal.payload = payload;
    const stats = importStats(payload, state.data.moves);
    preview.innerHTML = `<div class="notice"><strong>${stats.count} movimientos · ${h(currency(stats.output))} en salidas</strong><br>${stats.undated} sin fecha y ${stats.aggregate} agrupados.${stats.existing ? ` Se omitirán ${stats.existing} ya presentes.` : ''}${stats.income ? `<br>Ingresos ${h(currency(stats.income))}` : ''}</div><p class="hint dialog-state">El archivo se guardará en el hogar ${h(state.data.household.name)}.</p>`;
    submit.disabled = false;
  } catch (error) {
    if (!input.isConnected || input.files[0] !== file) return;
    preview.textContent = '';
    formMessage(form, friendly(error));
  }
}

const actions = {
  exit: () => void exit(),
  'close-dialog': () => dialog.close(),
  'new-move': button => openMove(null, button.dataset),
  'edit-move': button => { const row = find('moves', button.dataset.id); if (row) openMove(row); },
  'ask-void': button => { const row = find('moves', button.dataset.id); if (row) modal(row.voided ? 'Restaurar movimiento' : 'Anular movimiento', confirmVoid(row), { row }); },
  'move-history': button => void showHistory(button),
  'period-drill': button => goToMovements({ period: button.dataset.period }),
  'category-drill': button => goToMovements({ category: button.dataset.category, flow: 'out' }),
  'review-drill': () => goToMovements({ review: 'review' }),
  'project-drill': button => goToMovements({ project: button.dataset.id, period: 'all' }),
  'clear-filters': () => goToMovements({ period: 'all' }),
  page: button => { state.page = Math.max(1, Number(button.dataset.page)); renderMovements(); },
  'new-goal': () => modal('Nueva meta', goalForm(null)),
  'edit-goal': button => { const row = find('goals', button.dataset.id); if (row) modal('Editar meta', goalForm(row), { row }); },
  'new-project': () => modal('Nueva inversión', projectForm(null)),
  'edit-project': button => { const row = find('projects', button.dataset.id); if (row) modal('Editar inversión', projectForm(row), { row }); },
  'new-budget': () => modal('Límite del presupuesto', budgetForm(null, state.budgetMonth)),
  'edit-budget': button => { const row = find('budgets', button.dataset.id); if (row) modal('Editar límite', budgetForm(row, state.budgetMonth), { row }); },
  'export-filtered': () => exportCsv(state.data, visibleRows(), true),
  'export-all': () => exportCsv(state.data, state.data.moves),
  backup: () => exportBackup(state.data),
  import: openImport,
  reload: async () => notify(await refreshData({ rebuild: true }) ? 'Historial actualizado.' : 'No se pudo actualizar. Revisa la conexión.'),
  invite: () => modal('Invitar a tu hogar', `<form id="invite-form"><label class="field">Correo de la otra cuenta<input name="email" type="email" maxlength="254" required></label><p class="hint dialog-state">Genera un código de un solo uso para la cuenta de tu pareja. Estará disponible 48 horas.</p>${formFooter('Generar código')}</form>`),
  'set-password': () => modal('Configurar mi contraseña', `<form id="set-password-form" class="stack"><label class="field">Nueva contraseña<input name="password" type="password" autocomplete="new-password" minlength="8" required></label><label class="field">Confirmar contraseña<input name="confirmation" type="password" autocomplete="new-password" minlength="8" required></label>${formFooter('Guardar contraseña')}</form>`),
  'copy-invite': async () => {
    const input = dialog.querySelector('[data-invite-code]');
    if (!input) return;
    try { await navigator.clipboard.writeText(input.value); notify('Código copiado.'); }
    catch { input.focus(); input.select(); }
  },
  'mobile-menu': () => modal('Más opciones', '<div class="actions"><button class="btn" data-view="budgets">Presupuesto</button><button class="btn" data-view="settings">Ajustes</button><button class="link-button" data-action="exit">Salir</button></div>'),
};

const submissions = {
  'sign-in-form': signIn,
  'sign-in-link-form': async form => {
    const email = String(new FormData(form).get('email')).trim();
    const store = await getStore();
    await store.sendLink(email);
    formMessage(form, 'Revisa tu correo y abre el enlace de acceso.', 'good');
  },
  'set-password-form': async form => {
    const fields = new FormData(form);
    const password = fields.get('password');
    if (password !== fields.get('confirmation')) throw new Error('Escribe la misma contraseña en ambos campos.');
    await state.store.changePassword(password);
    if (form.isConnected && dialog.open) dialog.close();
    notify('Contraseña guardada.');
  },
  'join-house-form': async form => {
    const fields = new FormData(form);
    await state.store.join(fields.get('code'));
    await refreshData({ rebuild: true, onboarding: true });
    notify('Ya formas parte del hogar.');
  },
  'move-form': form => saveRecord(form, 'moves', readMove(form), currentModal.row, 'Movimiento guardado.'),
  'void-form': form => {
    const row = currentModal.row;
    return saveRecord(form, 'moves', { voided: !row.voided }, row, row.voided ? 'Movimiento restaurado.' : 'Movimiento anulado.');
  },
  'goal-form': form => saveRecord(form, 'goals', readGoal(form), currentModal.row, 'Meta guardada.'),
  'project-form': form => saveRecord(form, 'projects', readProject(form), currentModal.row, 'Inversión guardada.'),
  'budget-form': form => {
    const fields = readBudget(form);
    const row = currentModal.row || state.data.budgets.find(item => item.month === fields.month && item.category === fields.category);
    state.budgetMonth = fields.month.slice(0, 7);
    return saveRecord(form, 'budgets', row ? { limit_cents: fields.limit_cents } : fields, row, 'Límite guardado.');
  },
  'invite-form': async form => {
    const token = await state.store.invite(new FormData(form).get('email'));
    if (!form.isConnected) return;
    modal('Código de invitación', `<p>Comparte este código con tu pareja. Lo usará al iniciar sesión con la cuenta indicada.</p><label class="field">Código<input value="${h(token)}" data-invite-code readonly></label><div class="actions dialog-actions"><button class="btn primary" data-action="copy-invite">Copiar código</button><button class="btn" data-action="close-dialog">Cerrar</button></div>`);
  },
  'import-form': async form => {
    if (state.mode !== 'cloud' || !currentModal.payload) throw new Error('Selecciona un historial en el hogar de Supabase.');
    const result = await state.store.importHistory(currentModal.payload);
    if (form.isConnected && dialog.open) dialog.close();
    await refreshData();
    if (state.data) goToMovements({ period: 'all' });
    notify(`${result.inserted} importados · ${result.skipped} ya registrados.`);
  },
};

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action], button[data-view]');
  if (!button) return;
  if (button.dataset.view) navigate(button.dataset.view);
  else if (Object.hasOwn(actions, button.dataset.action)) void actions[button.dataset.action](button);
});

document.addEventListener('submit', event => {
  const form = event.target;
  if (!Object.hasOwn(submissions, form.id)) return;
  event.preventDefault();
  void runForm(form, () => submissions[form.id](form));
});

document.addEventListener('input', event => {
  const input = event.target;
  if (input.matches('[data-search]')) {
    state.filters.query = input.value;
    state.page = 1;
    renderMovements();
  } else if (input.matches('[data-scenario]')) {
    state.scenarios[input.dataset.scenario] = input.value;
    updateScenario(input);
  }
});

document.addEventListener('change', event => {
  const input = event.target;
  const key = input.dataset.filter;
  if (key) {
    state.filters[key] = input.type === 'checkbox' ? input.checked : input.value;
    if (key === 'category') state.filters.subcategory = '';
    if (key === 'method') state.filters.instrument = '';
    state.page = 1;
    renderContent();
    root.querySelector(`[data-filter="${key}"]`)?.focus({ preventScroll: true });
  } else if (input.matches('[data-budget-month]') && input.value) {
    state.budgetMonth = input.value;
    renderContent();
  } else if (input.form?.id === 'move-form' && ['kind','category','method','undated'].includes(input.name)) {
    adaptMove(input.form, state.data, input.name);
  } else if (input.form?.id === 'import-form' && input.type === 'file') void previewImport(input);
});

dialog.addEventListener('close', () => { if (!dialog.open) { currentModal = {}; dialog.innerHTML = ''; } });
window.addEventListener('online', scheduleRefresh);
document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleRefresh(); });
setInterval(() => { if (state.mode === 'cloud' && state.data && !document.hidden) void refreshData(); }, 60_000);

void start();
