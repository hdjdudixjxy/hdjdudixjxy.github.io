import {
  categories, methods, kinds, outgoing, incoming, saving, expenseCategories, allInstruments,
  currency, compactMoney, today, showDate, catLabel, moveLabel, methodLabel, amountOf, activeRows,
  totals, savingsTotals, periodsFor, flowSeries, categoryTotals, goalIncludesDate, goalProgress, investmentTotals, needsReview,
} from './model.js?v=10';

export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const h = escape;
const palette = ['#304A7F', '#547DB6', '#4B8980', '#89A9D8', '#AA7C35', '#A9B7CD'];
const categoryShare = (amount, total) => amount * 100 / total < 0.5 ? '<1 %' : `${Math.round(amount * 100 / total)} %`;

export const navigation = {
  summary: ['Resumen', '<rect x="3.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.2"/>'],
  movements: ['Movimientos', '<path d="M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1"/>'],
  budgets: ['Presupuesto', '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M10 9v11"/>'],
  goals: ['Ahorro y metas', '<circle cx="12" cy="6" r="2"/><path d="M4 11h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/>'],
  investments: ['Inversiones', '<path d="M4 19.5h16M7 16v-4M12 16V8m5 8V4.5"/>'],
  settings: ['Ajustes', '<path d="M4 7h5m5 0h6M4 17h10m5 0h1"/><circle cx="11.5" cy="7" r="2.5"/><circle cx="16.5" cy="17" r="2.5"/>'],
};

export function brand() {
  return '<span class="brand"><img class="brand-mark" src="./marca-buen-fondo.svg" alt="" width="38" height="38">Buen Fondo</span>';
}

function navIcon(markup) {
  return `<svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${markup}</svg>`;
}

function navButton(page, active, mobileLabel) {
  const [label, icon] = navigation[page];
  return `<button class="nav-button" data-view="${page}"${active === page ? ' aria-current="page"' : ''}>${navIcon(icon)}${h(mobileLabel || label)}</button>`;
}

export function layout({ data, user, view, live, syncError }) {
  const name = data.members.find(member => member.user_id === user.id)?.display_name ?? 'Perfil';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => [...word][0]).join('').toUpperCase();
  const status = syncError ? 'Revisar conexión' : live ? 'En sincronía' : 'Conectado';
  return `<a class="skip" href="#main">Ir al contenido</a><div class="layout">
    <aside class="rail">${brand()}<nav class="nav" aria-label="Navegación principal">${Object.keys(navigation).map(key => navButton(key, view)).join('')}</nav>
    <div class="rail-footer"><strong>${h(name)}</strong><small>${h(data.household.name)}</small><button class="link-button" data-action="exit">Cerrar sesión</button></div></aside>
    <div><header class="topbar"><div class="topbar-left">${brand()}<strong>${h(data.household.name)}</strong><span class="status"><i class="status-dot${live ? ' live' : ''}"></i>${h(status)}</span></div>
    <div class="topbar-right"><button class="btn primary" data-action="new-move"><span aria-hidden="true">＋</span> Nuevo <span class="sr-only">movimiento</span></button><span class="avatar" title="${h(name)}">${h(initials)}</span></div></header>
    <main id="main" class="page" tabindex="-1"></main></div>
    <nav class="mobile-nav" aria-label="Navegación móvil">${navButton('summary', view)}${navButton('movements', view)}${navButton('goals', view, 'Metas')}${navButton('investments', view, 'Inversión')}
    <button class="nav-button" data-action="mobile-menu"${['budgets','settings'].includes(view) ? ' aria-current="page"' : ''}>${navIcon('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>')}Más</button></nav>
  </div>`;
}

export function entry(configured, user = null, progress = '') {
  let panel;
  if (progress) {
    panel = `<h2 role="status">${h(progress)}</h2>`;
  } else if (user) {
    panel = `<h2>Acceso pendiente</h2><p class="muted">La cuenta ${h(user.email)} aún no tiene asignado un perfil del hogar.</p>
      <button class="link-button" data-action="exit">Cerrar sesión</button>`;
  } else {
    panel = `<h2>${configured ? 'Iniciar sesión' : 'Conexión en preparación'}</h2>
      <p class="muted">${configured ? 'Tu sesión se mantendrá abierta en este navegador.' : 'El historial familiar estará disponible aquí cuando se active Supabase.'}</p>
      ${configured ? `<form id="sign-in-form" class="stack">
        <label class="field">Correo electrónico<input name="email" type="email" autocomplete="username" required></label>
        <label class="field">Contraseña de Buen Fondo<input name="password" type="password" autocomplete="current-password" required></label>
        <button class="btn primary" type="submit">Entrar</button><p class="notice error" data-form-message role="status"></p>
      </form>` : ''}`;
  }
  return `<div class="entry-page">
    <header class="entry-header">${brand()}</header>
    <main class="entry-center"><div class="entry-grid">
      <div class="entry-story"><img class="entry-emblem" src="./marca-buen-fondo.svg" width="86" height="86" alt="">
        <h1>Finanzas del hogar</h1><p>Movimientos, presupuesto y metas de ahorro para los dos.</p>
      </div>
      <section class="card entry-card">${panel}</section>
    </div></main>
  </div>`;
}

export function options(items, selected = '') {
  return items.map(entry => {
    const [value, label] = Array.isArray(entry) ? entry : [entry, entry];
    return `<option value="${h(value)}"${String(selected) === String(value) ? ' selected' : ''}>${h(label)}</option>`;
  }).join('');
}

export function categoryOptions(keys = Object.keys(categories), selected = '', all = false) {
  return options([...(all ? [['', 'Todas las categorías']] : []), ...keys.map(key => [key, catLabel(key)])], selected);
}

function periodSelect(rows, value, addMonths = false) {
  const months = [...new Set(rows.flatMap(row => row.happened_on ? [row.happened_on.slice(0, 7)] : []))].sort().reverse();
  if (value?.length === 7 && !months.includes(value)) months.unshift(value);
  return `<label class="field period-field">Período<select data-filter="period">${options(periodsFor(rows), value)}${(addMonths || value?.length === 7) && months.length ? `<optgroup label="Meses">${options(months, value)}</optgroup>` : ''}</select></label>`;
}

function heading(title, subtitle, controls = '', modifier = '') {
  return `<header class="page-heading${modifier ? ` ${modifier}` : ''}"><div><h1>${h(title)}</h1><p>${h(subtitle)}</p></div>${controls ? `<div class="hero-actions">${controls}</div>` : ''}</header>`;
}

function empty(title, description = '') {
  return `<div class="empty"><div><strong>${h(title)}</strong>${description ? `<span>${h(description)}</span>` : ''}</div></div>`;
}

function metric(label, value, hint, glyph, tone) {
  return `<article class="card metric${tone === 'saving' ? ' metric-saving' : ''}"><div class="metric-top">${h(label)}<span class="metric-icon ${tone}" aria-hidden="true">${glyph}</span></div><strong>${h(currency(value))}</strong><small>${h(hint)}</small></article>`;
}

function flowChart(rows, period) {
  const series = flowSeries(rows, period);
  const max = Math.max(0, ...series.flatMap(row => [row.income, row.out]));
  const unit = max ? 10 ** Math.floor(Math.log10(max)) : 100;
  const top = Math.max(100, Math.ceil((max || 100) / unit) * unit);
  return `<section class="card card-body"><header class="card-head"><div><h2>Flujo de dinero</h2><p>Selecciona una barra para revisar los movimientos.</p></div>
    <div class="chart-legend"><span><i class="swatch" style="--swatch:var(--flow-income)"></i>Ingresos</span><span><i class="swatch" style="--swatch:var(--flow-outgoing)"></i>Salidas</span></div></header>
    ${!max ? empty('Sin flujo con fecha en este período', 'Los ingresos y las salidas aparecerán aquí al registrar movimientos.') : `<div class="plot" role="group" aria-label="Ingresos y salidas por período"><div class="axis" aria-hidden="true">${[1, .75, .5, .25, 0].map(share => `<span>${h(compactMoney(top * share))}</span>`).join('')}</div>
    <div class="bars" style="--columns:${series.length}">${series.map(row => `<button class="bar-slot" data-action="period-drill" data-period="${h(row.key)}" aria-label="${h(`${row.label}, ingresos ${currency(row.income)}, salidas ${currency(row.out)}`)}"><span class="bar-pair" aria-hidden="true"><i class="bar" style="height:${100 * row.income / top}%"></i><i class="bar outgoing" style="height:${100 * row.out / top}%"></i></span><span class="bar-label">${h(row.label)}</span><span aria-hidden="true" class="bar-tooltip">${h(currency(row.income))} · ${h(currency(row.out))}</span></button>`).join('')}</div></div>`}</section>`;
}

function breakdown(rows) {
  const list = categoryTotals(rows);
  const total = list.reduce((sum, row) => sum + row.amount, 0);
  const visible = list.slice(0, 5);
  if (list.length > 5) visible.push({ key: '', label: 'Más categorías', amount: list.slice(5).reduce((sum, row) => sum + row.amount, 0) });
  let from = 0;
  const stops = visible.map((row, index) => {
    const to = from + row.amount * 100 / total;
    const stop = `${palette[index]} ${from}% ${to}%`;
    from = to;
    return stop;
  });
  return `<section class="card card-body"><header class="card-head"><div><h2>Salidas por categoría</h2><p>Gastos e inversión del período.</p></div></header>
    ${total ? `<div class="category-chart"><div class="donut" style="--donut:conic-gradient(${stops.join(',')})" aria-hidden="true"><div class="donut-inner"><span>Total</span><strong>${h(compactMoney(total))}</strong></div></div>
    <ul class="legend-list">${visible.map((row, index) => `<li><button class="legend-button" data-action="category-drill" data-category="${h(row.key)}" aria-label="${h(`${row.label}, ${currency(row.amount)}`)}"><i class="swatch" style="--swatch:${palette[index]}" aria-hidden="true"></i><span>${h(row.label)}</span><strong>${h(categoryShare(row.amount, total))}</strong></button></li>`).join('')}</ul></div>` : empty('Todavía no hay salidas')}</section>`;
}

export function progress(value, label, over = false) {
  const width = Math.min(100, Math.max(0, Math.round(value)));
  return `<div class="progress${over ? ' over' : ''}" role="progressbar" aria-label="${h(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${width}"><span style="width:${width}%"></span></div>`;
}

function newestFirst(a, b) {
  return (b.happened_on || '').localeCompare(a.happened_on || '')
    || (b.created_at || '').localeCompare(a.created_at || '')
    || moveLabel(a).localeCompare(moveLabel(b), 'es');
}

export function sorted(rows) {
  return [...rows].sort(newestFirst);
}

export const defaultMovementOrder = Object.freeze({ key: 'date', direction: 'desc' });

const alphabetic = [['asc', 'A a Z'], ['desc', 'Z a A']];
const movementColumns = {
  date: ['Fecha', row => row.happened_on, [['desc', 'más reciente primero'], ['asc', 'más antigua primero']]],
  concept: ['Concepto', moveLabel, alphabetic],
  category: ['Categoría', row => [catLabel(row.category), row.subcategory].filter(Boolean).join(' · '), alphabetic],
  method: ['Medio', methodLabel, alphabetic],
  person: ['Persona', (row, data) => personName(data, row.person_id), alphabetic],
  amount: ['Monto', amountOf, [['asc', 'menor a mayor'], ['desc', 'mayor a menor']]],
};
const movementCollator = new Intl.Collator('es-PE', { sensitivity: 'base', numeric: true });

export function orderMovements(data, rows, order = defaultMovementOrder) {
  const [, read] = movementColumns[order.key];
  const direction = order.direction === 'desc' ? -1 : 1;
  return rows.map(row => ({ row, value: read(row, data) })).sort((left, right) => {
    if (left.value == null || right.value == null) {
      if (left.value == null && right.value == null) return newestFirst(left.row, right.row);
      return left.value == null ? 1 : -1;
    }
    const comparison = typeof left.value === 'number' ? left.value - right.value : movementCollator.compare(left.value, right.value);
    return comparison * direction || newestFirst(left.row, right.row);
  }).map(item => item.row);
}

function movementHeader(key, order) {
  const [label, , directions] = movementColumns[key];
  const selected = order.key === key;
  const ariaSort = selected ? ` aria-sort="${order.direction === 'asc' ? 'ascending' : 'descending'}"` : '';
  return `<th scope="col"${key === 'amount' ? ' class="table-money"' : ''}${ariaSort}>
    <button type="button" class="sort-header" data-action="sort-movements" data-column="${key}" data-default-order="${directions[0][0]}">${label}<span class="sort-caret" aria-hidden="true"></span></button>
    <span class="mobile-table-label">${label}</span></th>`;
}

function movementOrderSelect(order) {
  const choices = Object.entries(movementColumns).flatMap(([key, [label, , directions]]) =>
    directions.map(([direction, description]) => [`${key}:${direction}`, `${label} · ${description}`]));
  return `<label class="field mobile-movement-sort">Ordenar por<select data-movement-order>${options(choices, `${order.key}:${order.direction}`)}</select></label>`;
}

function pageOf(rows, page) {
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.max(1, Math.min(pages, page));
  return { pages, current, visible: rows.slice((current - 1) * pageSize, current * pageSize) };
}

function pager(current, pages, action) {
  if (pages <= 1) return '';
  return `<nav class="pager" aria-label="Páginas del historial"><span>Página ${current} de ${pages}</span><div class="actions">
    <button class="btn compact" data-action="${action}" data-page="${current - 1}" ${current === 1 ? 'disabled' : ''}>Anterior</button>
    <button class="btn compact" data-action="${action}" data-page="${current + 1}" ${current === pages ? 'disabled' : ''}>Siguiente</button>
  </div></nav>`;
}

function styledAmount(row) {
  const [sign, color] = incoming.has(row.kind) || row.kind === 'saving_in' ? ['+', 'positive'] : outgoing.has(row.kind) || row.kind === 'saving_out' ? ['−', 'negative'] : ['', 'neutral'];
  return `<span class="amount ${color}">${sign}${h(currency(amountOf(row)))}</span>`;
}

export function summaryPage({ data, filters, syncError }) {
  const rows = activeRows(data.moves).filter(row => {
    if (filters.period === 'all') return true;
    if (filters.period === 'undated') return !row.happened_on;
    return row.happened_on?.startsWith(filters.period);
  });
  const sum = totals(rows);
  const goal = data.goals[0];
  const advance = goal ? goalProgress(goal, data.moves) : null;
  const unreviewed = rows.filter(needsReview).length;
  return `${heading('Resumen familiar', 'Ingresos, salidas y ahorro de tu hogar.', periodSelect(data.moves, filters.period, true), 'summary-heading')}
  <div class="stack">
  ${syncError ? '<div class="notice warning">La última sincronización falló. Revisa la conexión y actualiza la vista.</div>' : ''}
  <div class="metric-grid">
    ${metric('Ingresos', sum.income, 'Incluye ingresos de inversión', '+', 'teal')}
    ${metric('Salidas', sum.out, `${currency(sum.expense)} en gastos`, '−', 'rose')}
    ${metric('Ahorro neto', sum.saved, 'Aportes menos retiros', '◎', 'saving')}
    ${metric('Flujo neto', sum.net, 'Ingresos menos salidas', '≈', 'amber')}
  </div>
  <div class="split">${flowChart(rows, filters.period)}${breakdown(rows)}</div>
  <div class="half"><section class="card card-body hero-progress"><div class="card-head"><div><h2>Meta de ahorro</h2><p>${h(goal?.name ?? 'Ahorro familiar')}</p></div><button class="btn compact" data-action="view-savings-goal" data-goal-id="${h(goal?.id)}">Ver metas</button></div>
  ${advance ? `<div class="goal-main">${h(currency(advance.saved))}</div>${progress(advance.percent, 'Avance de la meta')}<div class="progress-line"><span>De ${h(currency(advance.target))}</span><strong>${advance.percent} %</strong></div>` : '<p class="muted">Crea una meta para ver el avance de los aportes.</p>'}</section>
  <section class="card card-body"><div class="card-head"><div><h2>Movimientos recientes</h2>${unreviewed ? `<button class="link-button" data-action="review-drill">${unreviewed} por revisar</button>` : ''}</div><button class="btn compact" data-view="movements">Ver registro</button></div>
  ${rows.length ? `<ul class="recent-list">${sorted(rows).slice(0, 4).map(row => `<li><button class="recent-row" data-action="edit-move" data-id="${h(row.id)}"><span><strong>${h(moveLabel(row))}</strong><small>${h(showDate(row.happened_on))} · ${h(catLabel(row.category))}</small></span>${styledAmount(row)}</button></li>`).join('')}</ul>` : empty('Sin movimientos')}</section></div></div>`;
}

export function personName(data, id) {
  return data.members.find(member => member.user_id === id)?.display_name || (id ? 'Perfil anterior' : 'Sin asignar');
}

function filterSelect(label, key, entries, value) {
  return `<label class="field">${h(label)}<select data-filter="${key}">${options(entries, value)}</select></label>`;
}

export function movementPage({ data, filters }) {
  return `${heading('Movimientos', 'Consulta y revisa el historial de tu hogar.', '<button class="btn" data-action="export-filtered">Descargar CSV</button>')}
  <div class="stack"><section class="card card-body"><div class="filters">
    <label class="field filter-search">Buscar<input type="search" data-search placeholder="Concepto, comercio o descripción" value="${h(filters.query)}"></label>
    ${periodSelect(data.moves, filters.period, true)}
    ${filterSelect('Flujo', 'flow', [['', 'Todos'], ['out', 'Salidas'], ['in', 'Ingresos'], ['saving', 'Ahorro']], filters.flow)}
    ${filterSelect('Tipo', 'kind', [['', 'Todos'], ...Object.entries(kinds)], filters.kind)}
    <label class="field">Categoría<select data-filter="category">${categoryOptions(undefined, filters.category, true)}</select></label>
    ${filters.category ? filterSelect('Subcategoría', 'subcategory', [['', 'Todas'], ...(categories[filters.category]?.[1] || [])], filters.subcategory) : ''}
    ${filterSelect('Medio de pago', 'method', [['', 'Todos'], ...Object.entries(methods).map(([key, [label]]) => [key, label])], filters.method)}
    ${filterSelect('Tarjeta, cuenta o billetera', 'instrument', [['', 'Todas'], ...(methods[filters.method]?.[1] || allInstruments)], filters.instrument)}
    ${filterSelect('Persona', 'person', [['', 'Todas'], ['family', 'Sin asignar'], ...data.members.map(member => [member.user_id, member.display_name])], filters.person)}
    ${filterSelect('Revisión', 'review', [['', 'Todos'], ['review', 'Por revisar'], ['aggregate', 'Gastos agrupados'], ['imported', 'Importados']], filters.review)}
    ${data.projects.length ? filterSelect('Inversión', 'project', [['', 'Todas'], ...data.projects.map(project => [project.id, project.name])], filters.project) : ''}
  </div><div class="actions" style="margin-top:.75rem"><label class="check"><input type="checkbox" data-filter="voided" ${filters.voided ? 'checked' : ''}> Incluir anulados</label><button class="link-button" data-action="clear-filters">Limpiar filtros</button></div></section>
  <section class="card card-body" id="movement-results" aria-label="Resultados"></section></div>`;
}

export function movementResults(data, rows, page, order = defaultMovementOrder) {
  if (!rows.length) return empty('Sin movimientos con esos filtros', 'Prueba otro período o registra un movimiento.');
  const { current, pages, visible } = pageOf(orderMovements(data, rows, order), page);
  const sum = totals(rows);
  return `<div class="summary-strip"><strong>${rows.length} ${rows.length === 1 ? 'movimiento' : 'movimientos'}</strong><span>Ingresos <strong>${h(currency(sum.income))}</strong></span><span>Salidas <strong>${h(currency(sum.out))}</strong></span><span>Ahorro neto <strong>${h(currency(sum.saved))}</strong></span></div>
  ${movementOrderSelect(order)}
  <div class="table-wrap"><table aria-label="Registro de movimientos" role="table"><thead><tr>${Object.keys(movementColumns).map(key => movementHeader(key, order)).join('')}<th scope="col"><span class="sr-only">Acciones</span></th></tr></thead><tbody>
  ${visible.map(row => `<tr><td class="table-date">${h(showDate(row.happened_on))}</td><td class="table-concept"><strong>${h(moveLabel(row))}</strong>${row.merchant ? `<small>${h(row.merchant)}</small>` : ''}<small>${h(kinds[row.kind])}${row.voided ? ' · Anulado' : row.is_aggregate ? ' · Agrupado' : needsReview(row) ? ' · Por revisar' : ''}</small></td>
  <td class="table-category">${h(catLabel(row.category))}${row.subcategory ? `<small>${h(row.subcategory)}</small>` : ''}</td><td class="table-method">${h(methodLabel(row))}${row.instrument && row.method !== 'cash' ? `<small>${h(methods[row.method]?.[0])}</small>` : ''}</td><td class="table-person">${h(personName(data, row.person_id))}</td><td class="table-money">${styledAmount(row)}</td>
  <td class="table-edit"><button class="btn compact" data-action="edit-move" data-id="${h(row.id)}" aria-label="${h(`Ver ${moveLabel(row)}`)}">Ver</button></td></tr>`).join('')}
  </tbody></table></div>${pager(current, pages, 'page')}`;
}

function savingsActions(goalId = '') {
  return `<div class="actions">
    <button class="btn primary" data-action="new-move" data-kind="saving_in" data-goal="${h(goalId)}">Registrar aporte</button>
    <button class="btn" data-action="new-move" data-kind="saving_out" data-goal="${h(goalId)}">Registrar retiro</button>
  </div>`;
}

function savingsHistory(data, rows, page, selectedGoal = null) {
  const title = selectedGoal ? 'Historial de la meta' : 'Historial de ahorro';
  const description = selectedGoal ? 'Aportes y retiros vinculados de todas las fechas.' : 'Aportes y retiros registrados en todos los años.';
  const { pages, current, visible } = pageOf(sorted(rows), page);
  const goalsById = new Map(data.goals.map(goal => [goal.id, goal]));
  const date = today();
  return `<section id="savings-history" class="card card-body" tabindex="-1" aria-labelledby="savings-history-title">
    <header class="card-head"><div><h2 id="savings-history-title">${title}</h2><p>${description}</p></div>
      ${!selectedGoal && data.goals.length ? savingsActions() : ''}
    </header>
    ${rows.length ? `<div class="table-wrap"><table class="savings-history-table" aria-labelledby="savings-history-title" role="table">
      <thead><tr><th scope="col">Fecha</th><th scope="col">Concepto</th>${selectedGoal ? '' : '<th scope="col">Meta</th>'}<th scope="col">Destino</th><th scope="col" class="table-money">Monto</th><th scope="col"><span class="sr-only">Acciones</span></th></tr></thead>
      <tbody>${visible.map(row => {
        const goal = goalsById.get(row.goal_id);
        let timing = '';
        if (goal && row.happened_on) {
          if (!goalIncludesDate(goal, row.happened_on)) timing = 'Fuera del período de la meta';
          else if (row.happened_on > date) timing = 'Fecha futura';
        }
        return `<tr>
          <td class="table-date">${h(showDate(row.happened_on))}</td>
          <td class="table-concept"><strong>${h(moveLabel(row))}</strong><small>${h(kinds[row.kind])}</small>${timing ? `<small class="savings-timing">${timing}</small>` : ''}</td>
          ${selectedGoal ? '' : `<td class="table-category">${h(goal?.name || 'Sin meta')}</td>`}
          <td class="table-method">${h(row.destination || 'Sin indicar')}</td>
          <td class="table-money">${styledAmount(row)}</td>
          <td class="table-edit"><button class="btn compact" data-action="edit-move" data-id="${h(row.id)}" aria-label="${h(`Ver ${moveLabel(row)}`)}">Ver</button></td>
        </tr>`;
      }).join('')}</tbody></table></div>${pager(current, pages, 'savings-page')}` : empty('Sin movimientos de ahorro', 'Los aportes y retiros registrados aparecerán aquí.')}
  </section>`;
}

function savingsOverview(data, rows, page) {
  const balance = savingsTotals(rows);
  return `<div class="metric-grid savings-metrics">
    ${metric('Saldo de ahorro', balance.balance, 'Aportes menos retiros', '◎', 'saving')}
    ${metric('Aportes', balance.deposits, 'Total registrado', '+', 'teal')}
    ${metric('Retiros', balance.withdrawals, 'Total registrado', '−', 'rose')}
  </div>${savingsHistory(data, rows, page)}`;
}

function savingsByGoal(data, rows, scenarios, savings) {
  const goal = data.goals.find(item => item.id === savings.goalId) || data.goals[0];
  if (!goal) return empty('Aún no hay metas', 'Crea una meta con un monto y una fecha límite.');
  const linked = rows.filter(row => row.goal_id === goal.id);
  const p = goalProgress(goal, linked);
  const scenario = scenarios[goal.id] ?? (p.actualMonthly > 0 ? String(p.actualMonthly / 100) : '');
  return `<label class="field savings-goal-picker">Meta<select data-goal-selector>${options(data.goals.map(item => [item.id, item.name]), goal.id)}</select></label>
    <article class="card card-body">
      <header class="card-head"><div><h2>${h(goal.name)}</h2><p>Del ${h(showDate(goal.starts_on))} al ${h(showDate(goal.target_on))}</p></div>
        <div class="actions"><span class="pill ${p.remaining ? 'accent' : 'good'}">${p.remaining ? `${p.percent} %` : 'Meta alcanzada'}</span><button class="btn compact" data-action="edit-goal" data-id="${h(goal.id)}">Editar meta</button></div>
      </header>
      ${goal.note ? `<p class="muted">${h(goal.note)}</p>` : ''}
      ${progress(p.percent, 'Avance de la meta')}
      <div class="detail-metrics">
        <div><small>Meta</small><strong>${h(currency(p.target))}</strong></div>
        <div><small>Ahorro en el período</small><strong>${h(currency(p.saved))}</strong></div>
        <div><small>Falta ahorrar</small><strong>${h(currency(p.remaining))}</strong></div>
        <div><small>Necesario por mes</small><strong>${p.requiredMonthly !== null ? h(currency(p.requiredMonthly)) : 'Fecha cerrada'}</strong></div>
      </div>
      <p class="savings-linked-total">Saldo vinculado de todas las fechas <strong>${h(currency(savingsTotals(linked).balance))}</strong></p>
      <div class="scenario"><label class="field">Aporte mensual para simular<input data-scenario="${h(goal.id)}" inputmode="decimal" maxlength="12" value="${h(scenario)}" placeholder="Ej. 500,00"></label><output data-scenario-result="${h(goal.id)}" aria-live="polite"></output></div>
      ${savingsActions(goal.id)}
    </article>
    ${savingsHistory(data, linked, savings.page, goal)}`;
}

export function goalPage({ data, scenarios, savings }) {
  const rows = activeRows(data.moves).filter(row => saving.has(row.kind));
  return `${heading('Ahorro y metas', 'Consulta tus aportes, retiros y el avance de tus metas.', '<button class="btn primary" data-action="new-goal">Nueva meta</button>')}
    <nav class="savings-views" aria-label="Vistas de ahorro">
      <button class="btn" data-action="savings-view" data-savings-view="general" aria-pressed="${savings.tab === 'general'}">General</button>
      <button class="btn" data-action="savings-view" data-savings-view="goals" aria-pressed="${savings.tab === 'goals'}">Por metas</button>
    </nav>
    <div class="stack">${savings.tab === 'goals' ? savingsByGoal(data, rows, scenarios, savings) : savingsOverview(data, rows, savings.page)}</div>`;
}

export function investmentPage({ data }) {
  return `${heading('Inversiones', 'Sigue el capital, los ingresos y los costos de cada actividad.', '<button class="btn primary" data-action="new-project">Nueva inversión</button>')}
  <div class="stack">${data.projects.length ? data.projects.map(project => {
    const p = investmentTotals(project.id, data.moves);
    return `<article class="card card-body"><div class="card-head"><div><h2>${h(project.name)}</h2>${project.note ? `<p>${h(project.note)}</p>` : ''}</div><button class="btn compact" data-action="edit-project" data-id="${h(project.id)}">Editar inversión</button></div>
    <div class="detail-metrics"><div><small>Capital invertido</small><strong>${h(currency(p.capital))}</strong></div><div><small>Ingresos</small><strong>${h(currency(p.income))}</strong></div><div><small>Costos y pérdidas</small><strong>${h(currency(p.costs))}</strong></div><div><small>Resultado acumulado</small><strong class="${p.net < 0 ? 'negative' : 'positive'}">${h(currency(p.net))}</strong></div></div>
    <p class="hint">El resultado incluye la recuperación del capital invertido.</p><div class="actions"><button class="btn primary" data-action="new-move" data-kind="investment_income" data-project="${h(project.id)}">Registrar ingreso</button><button class="btn" data-action="new-move" data-kind="investment_cost" data-project="${h(project.id)}">Registrar costo o pérdida</button><button class="btn" data-action="new-move" data-kind="investment_capital" data-project="${h(project.id)}">Registrar compra</button><button class="link-button" data-action="project-drill" data-id="${h(project.id)}">Ver movimientos</button></div></article>`;
  }).join('') : empty('Aún no hay inversiones', 'Añade una actividad para registrar la compra inicial, las ventas y los costos.')}</div>`;
}

export function budgetPage({ data, budgetMonth }) {
  const budgets = data.budgets.filter(row => row.month === `${budgetMonth}-01`);
  const rows = activeRows(data.moves).filter(row => row.happened_on?.startsWith(budgetMonth) && row.kind === 'expense');
  return `${heading('Presupuesto', 'Compara el gasto real con los límites que definieron.', `<label class="field">Mes<input type="month" data-budget-month value="${h(budgetMonth)}"></label><button class="btn primary" data-action="new-budget">Fijar límite</button>`)}
  <div class="half">${budgets.length ? budgets.map(budget => {
    const spent = rows.filter(row => row.category === budget.category).reduce((sum, row) => sum + amountOf(row), 0);
    const limit = Number(budget.limit_cents);
    const over = spent > limit;
    return `<article class="card card-body"><div class="card-head"><div><h2>${h(catLabel(budget.category))}</h2><p>${h(currency(spent))} de ${h(currency(limit))}</p></div><button class="btn compact" data-action="edit-budget" data-id="${h(budget.id)}">Editar límite</button></div>${progress(spent * 100 / limit, catLabel(budget.category), over)}<div class="progress-line"><span>${over ? 'Exceso' : 'Disponible'}</span><strong class="${over ? 'negative' : ''}">${h(currency(Math.abs(limit - spent)))}</strong></div></article>`;
  }).join('') : `<div class="card card-body">${empty('Sin límites para este mes', 'Elige una categoría para fijar un presupuesto mensual.')}</div>`}</div>`;
}

export function settingsPage({ data, syncError }) {
  const pendingPartner = data.members.length === 1 && data.household.partner_name;
  return `${heading('Ajustes', 'Administra los perfiles y tus copias de respaldo.')}
  <div class="half"><section class="card card-body stack"><div><h2>${h(data.household.name)}</h2><p class="hint">${data.members.length} de 2 perfiles</p></div>
  <ul class="clean-list">${data.members.map(member => `<li class="record-line"><strong>${h(member.display_name)}</strong><span class="pill">${data.household.owner_id === member.user_id ? 'Propietario' : 'Miembro'}</span></li>`).join('')}
  ${pendingPartner ? `<li class="record-line"><strong>${h(pendingPartner)}</strong><span class="pill warn">Acceso pendiente</span></li>` : ''}</ul>
  <div class="actions"><button class="btn" data-action="set-password">Cambiar mi contraseña</button><button class="link-button" data-action="exit">Cerrar sesión</button></div></section>
  <section class="card card-body stack"><div><h2>Historial y respaldo</h2><p class="hint">Descarga tus movimientos o un respaldo de los registros, metas, inversiones y presupuestos.</p></div>
  <div class="actions"><button class="btn" data-action="export-all">Exportar CSV</button><button class="btn" data-action="backup">Descargar respaldo</button><button class="btn primary" data-action="import">Importar historial</button></div></section>
  <section class="card card-body"><div class="card-head"><div><h2>Conexión</h2><p>${syncError ? 'Revisa el estado de tu proyecto y vuelve a intentar.' : 'Los cambios del hogar se sincronizan con Supabase.'}</p></div><button class="btn" data-action="reload">Actualizar</button></div></section></div>`;
}
