import { allInstruments, categories, methods, kinds, investing, saving, expenseCategories, parseMoney, validDate, today, showDate, moveLabel } from './model.js?v=3';
import { escape as h, categoryOptions, options, personName } from './views.js?v=3';

function textField(label, name, value = '', max = 120, attrs = '') {
  return `<label class="field">${h(label)}<input name="${name}" value="${h(value)}" maxlength="${max}" ${attrs}></label>`;
}

function dateField(label, name, value, required = true) {
  return `<label class="field">${h(label)}<input name="${name}" type="date" min="1900-01-01" max="9999-12-31" value="${h(value)}" ${required ? 'required' : ''}></label>`;
}

function selectField(label, name, items, value) {
  return `<label class="field">${h(label)}<select name="${name}">${options(items, value)}</select></label>`;
}

function moneyField(label, name, cents) {
  return textField(label, name, cents == null ? '' : String(cents / 100), 12, 'inputmode="decimal" placeholder="0,00" required');
}

function textarea(label, name, value = '') {
  return `<label class="field wide">${h(label)}<textarea name="${name}" maxlength="2500">${h(value)}</textarea></label>`;
}

export function formFooter(label = 'Guardar') {
  return `<p class="notice error dialog-state" data-form-message></p><div class="actions dialog-actions"><button type="button" class="btn" data-action="close-dialog">Cancelar</button><button class="btn primary" type="submit">${h(label)}</button></div>`;
}

export function moveForm(data, user, row, preset) {
  const kind = row?.kind || preset.kind || 'expense';
  const person = row ? (row.person_id || '') : user.id;
  const date = row ? row.happened_on : today();
  const source = row?.source_meta || {};
  const history = row ? `<section class="dialog-source"><details><summary>Origen y actividad</summary>
    <p class="hint">Registró ${h(personName(data, row.recorded_by))}.${source.file ? ` ${h(source.file)} · ${h(source.sheet)} · fila ${h(source.row)}. Categoría original: ${h(source.original_category || 'Sin categoría')}. Fecha original: ${h(source.original_date || 'Sin fecha')}.` : ''}</p>
    ${source.review_reason ? `<p class="notice warning">${h(source.review_reason)}</p>` : ''}<button type="button" class="btn compact" data-action="move-history" data-id="${h(row.id)}">Ver cambios</button><div data-history-result class="dialog-state"></div></details></section>` : '';
  const initialConcept = row?.concept || '';
  return `<form id="move-form"><div class="fields">
    ${selectField('Tipo de movimiento', 'kind', Object.entries(kinds), kind)}${moneyField('Monto en soles', 'amount', row?.amount_cents)}
    ${dateField('Fecha', 'date', date, !!date)}<label class="check"><input type="checkbox" name="undated" ${date ? '' : 'checked'}> Fecha por confirmar</label>
    ${selectField('Categoría', 'category', Object.keys(categories).map(key => [key, categories[key][0]]), row?.category || 'otros')}
    ${selectField('Subcategoría', 'subcategory', [['', 'Sin subcategoría'], ...(categories[row?.category || 'otros']?.[1] || [])], row?.subcategory || '')}
    <p class="notice wide" data-requirement></p>
    ${selectField('Meta de ahorro', 'goal', [['', 'Seleccionar meta'], ...data.goals.map(item => [item.id, item.name])], row?.goal_id || preset.goal || '')}
    ${selectField('Inversión', 'project', [['', 'Seleccionar inversión'], ...data.projects.map(item => [item.id, item.name])], row?.project_id || preset.project || '')}
    ${textField('Concepto', 'concept', initialConcept, 240, 'placeholder="Ej. Compra para casa"')}${textField('Comercio o establecimiento', 'merchant', row?.merchant, 160)}
    ${selectField('Medio de pago', 'method', Object.entries(methods).map(([key, [label]]) => [key, label]), row?.method || 'unknown')}
    ${selectField('Tarjeta, cuenta o billetera', 'instrument', [['', 'Seleccionar'], ...allInstruments], row?.instrument || '')}
    ${selectField('Destino', 'destination', [['', 'Seleccionar'], ...allInstruments, 'Cuenta de ahorro familiar', 'Otra cuenta propia'], row?.destination || '')}
    ${selectField('Persona', 'person', [['', 'Hogar'], ...data.members.map(member => [member.user_id, member.display_name])], person)}
    ${textarea('Descripción (opcional)', 'note', row?.note)}
    <label class="check"><input type="checkbox" name="aggregate" ${row?.is_aggregate ? 'checked' : ''}> Gasto agrupado</label>
    <label class="check"><input type="checkbox" name="pending" ${row?.review_state === 'pending' ? 'checked' : ''}> Revisar después</label>
  </div>${history}${row ? `<div class="actions dialog-state"><button type="button" class="link-button ${row.voided ? '' : 'danger'}" data-action="ask-void" data-id="${h(row.id)}">${row.voided ? 'Restaurar movimiento' : 'Anular movimiento'}</button>${row.voided ? '<span class="pill warn">Anulado</span>' : ''}</div>` : ''}${formFooter()}</form>`;
}

const movementCategory = kind => kind === 'income' ? 'ingresos' : kind === 'transfer' ? 'transferencia' : saving.has(kind) ? 'ahorro' : investing.has(kind) ? 'inversion' : 'otros';

function showField(field, show, required = false) {
  field.closest('label').hidden = !show;
  field.required = show && required;
  field.disabled = !show;
}

function replaceOptions(field, list, selected) {
  field.innerHTML = options(list, selected);
}

export function adaptMove(form, data, changedField = '') {
  const e = form.elements;
  const kind = e.kind.value;
  const isExpense = kind === 'expense';
  const isSaving = saving.has(kind);
  const isInvestment = investing.has(kind);
  const internal = kind === 'transfer';
  const keys = isExpense ? expenseCategories : [movementCategory(kind)];
  let category = keys.includes(e.category.value) ? e.category.value : movementCategory(kind);
  e.category.innerHTML = categoryOptions(keys, category);
  const subcategories = categories[category][1];
  const recommended = {
    saving_in: 'Aporte', saving_out: 'Retiro', transfer: 'Entre cuentas',
    investment_capital: 'Equipo y activos', investment_income: 'Ventas y ganancias', investment_cost: 'Materiales y operación',
  }[kind];
  const subcategory = subcategories.includes(e.subcategory.value) ? e.subcategory.value : recommended || '';
  replaceOptions(e.subcategory, [['', 'Sin subcategoría'], ...subcategories], subcategory);
  showField(e.goal, isSaving, true);
  showField(e.project, isInvestment, true);
  showField(e.destination, isSaving || internal, internal);
  e.concept.required = category !== 'otros' && !isSaving && !internal;
  e.concept.closest('label').firstChild.textContent = e.concept.required ? 'Concepto' : 'Concepto (opcional)';
  e.date.required = !e.undated.checked;
  e.date.disabled = e.undated.checked;
  const method = e.method.value;
  const instruments = methods[method][1];
  const list = internal && !instruments.length ? allInstruments : instruments;
  const previous = e.instrument.value;
  const selected = list.includes(previous) ? previous : method === 'cash' ? 'Efectivo' : '';
  replaceOptions(e.instrument, [['', 'Seleccionar'], ...list], selected);
  showField(e.instrument, !!list.length, method !== 'cash' || internal);
  if (changedField === 'kind' && !isExpense) e.aggregate.checked = false;
  showField(e.aggregate, isExpense);
  const requirement = form.querySelector('[data-requirement]');
  requirement.textContent = isSaving && !data.goals.length ? 'Crea primero una meta en Ahorro y metas.' : isInvestment && !data.projects.length ? 'Crea primero un proyecto en Inversiones.' : '';
  form.querySelector('button[type="submit"]').disabled = !!requirement.textContent;
}

function clean(data, name) { return String(data.get(name) ?? '').trim() || null; }

function positiveAmount(data, name = 'amount') {
  const cents = parseMoney(data.get(name));
  if (!cents) throw new Error('Escribe un monto mayor que cero con hasta dos decimales.');
  return cents;
}

export function readMove(form) {
  const data = new FormData(form);
  const kind = clean(data, 'kind');
  const category = clean(data, 'category');
  const date = data.has('undated') ? null : clean(data, 'date');
  const instrument = clean(data, 'instrument');
  const destination = clean(data, 'destination');
  let concept = clean(data, 'concept');
  if (!concept && (saving.has(kind) || kind === 'transfer')) concept = kinds[kind];
  if (!concept && category !== 'otros') throw new Error('Escribe el concepto del movimiento.');
  if (!data.has('undated') && !validDate(date)) throw new Error('Escribe una fecha válida o marca «Fecha por confirmar».');
  if (kind === 'transfer' && (!instrument || !destination || instrument === destination)) throw new Error('Selecciona un origen y un destino distintos.');
  return {
    kind, category, happened_on: date, concept, instrument, destination, amount_cents: positiveAmount(data),
    subcategory: clean(data, 'subcategory'), merchant: clean(data, 'merchant'), note: clean(data, 'note'),
    method: clean(data, 'method'), person_id: clean(data, 'person'), goal_id: clean(data, 'goal'), project_id: clean(data, 'project'),
    is_aggregate: data.has('aggregate'), review_state: data.has('pending') ? 'pending' : 'normal',
  };
}

export function goalForm(goal) {
  const year = today().slice(0, 4);
  return `<form id="goal-form"><div class="fields">${textField('Nombre de la meta', 'name', goal?.name, 120, 'required')}${moneyField('Meta en soles', 'amount', goal?.target_cents)}
    ${dateField('Fecha de inicio', 'starts', goal?.starts_on || today())}${dateField('Fecha límite', 'target', goal?.target_on || `${year}-12-31`)}${textarea('Descripción (opcional)', 'note', goal?.note)}</div>${formFooter()}</form>`;
}

export function readGoal(form) {
  const data = new FormData(form);
  const starts = clean(data, 'starts');
  const target = clean(data, 'target');
  if (!validDate(starts) || !validDate(target) || starts > target) throw new Error('La fecha límite debe ser igual o posterior al inicio.');
  const name = clean(data, 'name');
  if (!name) throw new Error('Escribe un nombre para la meta.');
  return { name, target_cents: positiveAmount(data), starts_on: starts, target_on: target, note: clean(data, 'note') };
}

export function projectForm(project) {
  return `<form id="project-form"><div class="fields"><div class="wide">${textField('Nombre de la inversión', 'name', project?.name, 120, 'required')}</div>${textarea('Descripción (opcional)', 'note', project?.note)}</div>${formFooter()}</form>`;
}

export function readProject(form) {
  const data = new FormData(form);
  const name = clean(data, 'name');
  if (!name) throw new Error('Escribe un nombre para la inversión.');
  return { name, note: clean(data, 'note') };
}

export function budgetForm(budget, month) {
  const keys = budget ? [budget.category] : expenseCategories;
  return `<form id="budget-form"><div class="fields">${selectField('Categoría', 'category', keys.map(key => [key, categories[key][0]]), budget?.category || 'alimentacion')}${moneyField('Límite en soles', 'amount', budget?.limit_cents)}<label class="field">Mes<input type="month" name="month" value="${h(budget?.month?.slice(0, 7) || month)}" ${budget ? 'readonly' : ''} required></label></div>${formFooter()}</form>`;
}

export function readBudget(form) {
  const data = new FormData(form);
  const month = `${clean(data, 'month')}-01`;
  if (!validDate(month)) throw new Error('Selecciona un mes válido.');
  return { category: clean(data, 'category'), month, limit_cents: positiveAmount(data) };
}

export function connectForm(config) {
  return `<form id="connect-form"><div class="fields"><div class="wide">${textField('URL del proyecto', 'url', config?.url, 180, 'type="url" placeholder="https://proyecto.supabase.co" required')}</div><div class="wide">${textField('Clave publicable de Supabase', 'key', config?.key, 600, 'spellcheck="false" placeholder="sb_publishable_…" required')}</div></div><p class="hint dialog-state">Encuentra la URL y la clave publicable en la opción Connect de tu proyecto.</p>${formFooter('Conectar')}</form>`;
}

export function confirmVoid(row) {
  return `<form id="void-form"><p>${row.voided ? 'El movimiento volverá a aparecer en los totales.' : 'El movimiento quedará en el historial de anulados y se retirará de los totales.'}</p><p><strong>${h(moveLabel(row))}</strong> · ${h(showDate(row.happened_on))}</p>${formFooter(row.voided ? 'Restaurar' : 'Anular')}</form>`;
}
