import {
  categories, methods, kinds, outgoing, incoming, saving, expenseCategories, allInstruments,
  currency, compactMoney, today, showDate, catLabel, moveLabel, methodLabel, amountOf, activeRows,
  totals, periodsFor, flowSeries, categoryTotals, goalProgress, investmentTotals, needsReview,
} from './model.js?v=3';

export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const h = escape;
const palette = ['#634dcb', '#23977d', '#d17b61', '#487cc0', '#cc9d40', '#aaa5c0'];
const categoryShare = (amount, total) => amount * 100 / total < 0.5 ? '<1 %' : `${Math.round(amount * 100 / total)} %`;

export const navigation = {
  summary: ['Resumen', '▦'], movements: ['Movimientos', '≡'], budgets: ['Presupuesto', '▤'],
  goals: ['Ahorro y metas', '◎'], investments: ['Inversiones', '◈'], settings: ['Ajustes', '⚙'],
};

export function brand() {
  return '<span class="brand"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>Saldo Claro</span>';
}

function navButton(page, active, mobileLabel) {
  const [label, glyph] = navigation[page];
  return `<button class="nav-button" data-view="${page}"${active === page ? ' aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${glyph}</span>${h(mobileLabel || label)}</button>`;
}

export function layout({ data, user, view, mode, live, syncError }) {
  const name = data.members.find(member => member.user_id === user.id)?.display_name ?? 'Perfil';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => [...word][0]).join('').toUpperCase();
  const demo = mode === 'demo';
  const status = demo ? 'Vista de ejemplo' : syncError ? 'Revisar conexión' : live ? 'En sincronía' : 'Conectado';
  return `<a class="skip" href="#main">Ir al contenido</a><div class="layout">
    <aside class="rail">${brand()}<nav class="nav" aria-label="Navegación principal">${Object.keys(navigation).map(key => navButton(key, view)).join('')}</nav>
    <div class="rail-footer"><strong>${h(name)}</strong><small>${h(data.household.name)}</small><br><button class="link-button" data-action="exit">${demo ? 'Salir de la prueba' : 'Cerrar sesión'}</button></div></aside>
    <div><header class="topbar"><div class="topbar-left">${brand()}<strong>${h(data.household.name)}</strong><span class="status"><i class="status-dot${live ? ' live' : ''}"></i>${h(status)}</span></div>
    <div class="topbar-right">${demo ? '<button class="btn compact" data-action="connection-entry">Conectar</button>' : ''}<button class="btn primary" data-action="new-move"><span aria-hidden="true">＋</span> Nuevo <span class="sr-only">movimiento</span></button><span class="avatar" title="${h(name)}">${h(initials)}</span></div></header>
    <main id="main" class="page" tabindex="-1"></main></div>
    <nav class="mobile-nav" aria-label="Navegación móvil">${navButton('summary', view)}${navButton('movements', view)}${navButton('goals', view, 'Metas')}${navButton('investments', view, 'Inversión')}
    <button class="nav-button" data-action="mobile-menu"${['budgets','settings'].includes(view) ? ' aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">⋯</span>Más</button></nav>
  </div>`;
}

export function entry(configured, user = null) {
  const story = `<div class="entry-story"><h1>Las cuentas de casa, claras.</h1><p>Movimientos, presupuesto y metas en un solo espacio para tu hogar.</p></div>`;
  if (user) return `<div class="entry-page">${brand()}<div class="entry-center"><div class="entry-grid">${story}
    <section class="card entry-card"><h2>Tu espacio familiar</h2><p class="muted">${h(user.email)}</p>
    <form id="new-house-form" class="stack"><div class="fields"><label class="field">Nombre del hogar<input name="household" maxlength="100" placeholder="Nuestro hogar" required></label><label class="field">Tu nombre<input name="profile" maxlength="60" autocomplete="nickname" required></label></div><button class="btn primary">Crear hogar</button><p class="notice error" data-form-message></p></form>
    <form id="join-house-form" class="stack"><h3>Unirme con un código</h3><div class="fields"><label class="field">Código de invitación<input name="code" maxlength="32" spellcheck="false" required></label><label class="field">Tu nombre<input name="profile" maxlength="60" autocomplete="nickname" required></label></div><button class="btn">Unirme al hogar</button><p class="notice error" data-form-message></p></form>
    <button class="link-button" data-action="exit">Cerrar sesión</button></section></div></div></div>`;
  return `<div class="entry-page">${brand()}<div class="entry-center"><div class="entry-grid">${story}
    <section class="card entry-card"><h2>${configured ? 'Iniciar sesión' : 'Conecta tu espacio familiar'}</h2><p class="muted">${configured ? 'Usa tu cuenta personal para acceder al hogar.' : 'Completa la conexión a tu proyecto de Supabase para guardar movimientos entre dispositivos.'}</p>
    ${configured ? `<form id="sign-in-form" class="stack"><label class="field">Correo electrónico<input name="email" type="email" autocomplete="username" required></label><label class="field">Contraseña<input name="password" type="password" autocomplete="current-password" required></label><button class="btn primary">Entrar</button><p class="notice error" data-form-message></p></form>` : '<button class="btn primary" data-action="connect">Configurar Supabase</button>'}
    <div class="actions" style="margin-top:.7rem"><button class="link-button" data-action="demo">Explorar ejemplo</button>${configured ? '<button class="link-button" data-action="connect">Ajustar conexión</button>' : ''}</div></section></div></div></div>`;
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

function heading(title, subtitle, controls = '') {
  return `<header class="page-heading"><div><h1>${h(title)}</h1><p>${h(subtitle)}</p></div><div class="hero-actions">${controls}</div></header>`;
}

function empty(title, description = '') {
  return `<div class="empty"><div><strong>${h(title)}</strong>${description ? `<span>${h(description)}</span>` : ''}</div></div>`;
}

function metric(label, value, hint, glyph, tone) {
  return `<article class="card metric"><div class="metric-top">${h(label)}<span class="metric-icon ${tone}" aria-hidden="true">${glyph}</span></div><strong>${h(currency(value))}</strong><small>${h(hint)}</small></article>`;
}

function flowChart(rows, period) {
  const series = flowSeries(rows, period);
  const max = Math.max(0, ...series.flatMap(row => [row.income, row.out]));
  const unit = max ? 10 ** Math.floor(Math.log10(max)) : 100;
  const top = Math.max(100, Math.ceil((max || 100) / unit) * unit);
  return `<section class="card card-body"><header class="card-head"><div><h2>Flujo de dinero</h2><p>Selecciona una barra para revisar los movimientos.</p></div>
    <div class="chart-legend"><span><i class="swatch" style="--swatch:#6855d0"></i>Ingresos</span><span><i class="swatch" style="--swatch:#bdb0ed"></i>Salidas</span></div></header>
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

export function sorted(rows) {
  return [...rows].sort((a, b) => (b.happened_on || '').localeCompare(a.happened_on || '') || (b.created_at || '').localeCompare(a.created_at || '') || moveLabel(a).localeCompare(moveLabel(b), 'es'));
}

function styledAmount(row) {
  const [sign, color] = incoming.has(row.kind) || row.kind === 'saving_in' ? ['+', 'positive'] : outgoing.has(row.kind) || row.kind === 'saving_out' ? ['−', 'negative'] : ['', 'neutral'];
  return `<span class="amount ${color}">${sign}${h(currency(amountOf(row)))}</span>`;
}

export function summaryPage({ data, filters, mode, syncError }) {
  const rows = activeRows(data.moves).filter(row => {
    if (filters.period === 'all') return true;
    if (filters.period === 'undated') return !row.happened_on;
    return row.happened_on?.startsWith(filters.period);
  });
  const sum = totals(rows);
  const goal = data.goals[0];
  const advance = goal ? goalProgress(goal, data.moves) : null;
  const unreviewed = rows.filter(needsReview).length;
  return `${heading('Resumen familiar', 'Ingresos, salidas y ahorro de tu hogar.', periodSelect(data.moves, filters.period, true))}
  <div class="stack">${mode === 'demo' ? '<div class="notice"><strong>Vista de ejemplo.</strong> Explora con datos ficticios y conecta Supabase para abrir tu hogar.</div>' : ''}
  ${syncError ? '<div class="notice warning">La última sincronización falló. Revisa la conexión y actualiza la vista.</div>' : ''}
  <div class="metric-grid">
    ${metric('Ingresos', sum.income, 'Incluye ingresos de inversión', '+', 'teal')}
    ${metric('Salidas', sum.out, `${currency(sum.expense)} en gastos`, '−', 'rose')}
    ${metric('Ahorro neto', sum.saved, 'Aportes menos retiros', '◎', '')}
    ${metric('Flujo neto', sum.net, 'Ingresos menos salidas', '≈', 'amber')}
  </div>
  <div class="split">${flowChart(rows, filters.period)}${breakdown(rows)}</div>
  <div class="half"><section class="card card-body hero-progress"><div class="card-head"><div><h2>Meta de ahorro</h2><p>${h(goal?.name ?? 'Ahorro familiar')}</p></div><button class="btn compact" data-view="goals">Ver metas</button></div>
  ${advance ? `<div class="goal-main">${h(currency(advance.saved))}</div>${progress(advance.percent, 'Avance de la meta')}<div class="progress-line"><span>De ${h(currency(advance.target))}</span><strong>${advance.percent} %</strong></div>` : '<p class="muted">Crea una meta para ver el avance de los aportes.</p>'}</section>
  <section class="card card-body"><div class="card-head"><div><h2>Movimientos recientes</h2>${unreviewed ? `<button class="link-button" data-action="review-drill">${unreviewed} por revisar</button>` : ''}</div><button class="btn compact" data-view="movements">Ver registro</button></div>
  ${rows.length ? `<ul class="recent-list">${sorted(rows).slice(0, 4).map(row => `<li><button class="recent-row" data-action="edit-move" data-id="${h(row.id)}"><span><strong>${h(moveLabel(row))}</strong><small>${h(showDate(row.happened_on))} · ${h(catLabel(row.category))}</small></span>${styledAmount(row)}</button></li>`).join('')}</ul>` : empty('Sin movimientos')}</section></div></div>`;
}

export function personName(data, id) {
  return data.members.find(member => member.user_id === id)?.display_name || (id ? 'Perfil anterior' : 'Hogar');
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
    ${filterSelect('Persona', 'person', [['', 'Todas'], ['family', 'Hogar'], ...data.members.map(member => [member.user_id, member.display_name])], filters.person)}
    ${filterSelect('Revisión', 'review', [['', 'Todos'], ['review', 'Por revisar'], ['aggregate', 'Gastos agrupados'], ['imported', 'Importados']], filters.review)}
    ${data.projects.length ? filterSelect('Inversión', 'project', [['', 'Todas'], ...data.projects.map(project => [project.id, project.name])], filters.project) : ''}
  </div><div class="actions" style="margin-top:.75rem"><label class="check"><input type="checkbox" data-filter="voided" ${filters.voided ? 'checked' : ''}> Incluir anulados</label><button class="link-button" data-action="clear-filters">Limpiar filtros</button></div></section>
  <section class="card card-body" id="movement-results" aria-label="Resultados"></section></div>`;
}

export function movementResults(data, rows, page) {
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(pages, page);
  const visible = sorted(rows).slice((current - 1) * pageSize, current * pageSize);
  const sum = totals(rows);
  if (!rows.length) return empty('Sin movimientos con esos filtros', 'Prueba otro período o registra un movimiento.');
  return `<div class="summary-strip"><strong>${rows.length} ${rows.length === 1 ? 'movimiento' : 'movimientos'}</strong><span>Ingresos <strong>${h(currency(sum.income))}</strong></span><span>Salidas <strong>${h(currency(sum.out))}</strong></span><span>Ahorro neto <strong>${h(currency(sum.saved))}</strong></span></div>
  <div class="table-wrap"><table aria-label="Registro de movimientos" role="table"><thead><tr><th scope="col">Fecha</th><th scope="col">Concepto</th><th scope="col">Categoría</th><th scope="col">Medio</th><th scope="col">Persona</th><th scope="col" class="table-money">Monto</th><th scope="col"><span class="sr-only">Acciones</span></th></tr></thead><tbody>
  ${visible.map(row => `<tr><td class="table-date">${h(showDate(row.happened_on))}</td><td class="table-concept"><strong>${h(moveLabel(row))}</strong>${row.merchant ? `<small>${h(row.merchant)}</small>` : ''}<small>${h(kinds[row.kind])}${row.voided ? ' · Anulado' : row.is_aggregate ? ' · Agrupado' : needsReview(row) ? ' · Por revisar' : ''}</small></td>
  <td class="table-category">${h(catLabel(row.category))}${row.subcategory ? `<small>${h(row.subcategory)}</small>` : ''}</td><td class="table-method">${h(methodLabel(row))}${row.instrument && row.method !== 'cash' ? `<small>${h(methods[row.method]?.[0])}</small>` : ''}</td><td class="table-person">${h(personName(data, row.person_id))}</td><td class="table-money">${styledAmount(row)}</td>
  <td class="table-edit"><button class="btn compact" data-action="edit-move" data-id="${h(row.id)}" aria-label="${h(`Ver ${moveLabel(row)}`)}">Ver</button></td></tr>`).join('')}
  </tbody></table></div>${pages > 1 ? `<div class="pager"><span>Página ${current} de ${pages}</span><div class="actions"><button class="btn compact" data-action="page" data-page="${current - 1}" ${current === 1 ? 'disabled' : ''}>Anterior</button><button class="btn compact" data-action="page" data-page="${current + 1}" ${current === pages ? 'disabled' : ''}>Siguiente</button></div></div>` : ''}`;
}

export function goalPage({ data, scenarios }) {
  return `${heading('Ahorro y metas', 'Registra aportes y retiros y proyecta el avance de cada meta.', '<button class="btn primary" data-action="new-goal">Nueva meta</button>')}
  <div class="stack">${data.goals.length ? data.goals.map(goal => {
    const p = goalProgress(goal, data.moves);
    const scenario = scenarios[goal.id] ?? (p.actualMonthly > 0 ? String(p.actualMonthly / 100) : '');
    return `<article class="card card-body"><div class="card-head"><div><h2>${h(goal.name)}</h2><p>${h(showDate(goal.starts_on))} · ${h(showDate(goal.target_on))}</p></div><div class="actions"><span class="pill ${p.remaining ? 'purple' : 'good'}">${p.remaining ? `${p.percent} %` : 'Meta alcanzada'}</span><button class="btn compact" data-action="edit-goal" data-id="${h(goal.id)}">Editar meta</button></div></div>
    ${goal.note ? `<p class="muted">${h(goal.note)}</p>` : ''}${progress(p.percent, 'Avance del ahorro')}
    <div class="detail-metrics"><div><small>Meta</small><strong>${h(currency(p.target))}</strong></div><div><small>Ahorro acumulado</small><strong>${h(currency(p.saved))}</strong></div><div><small>Falta ahorrar</small><strong>${h(currency(p.remaining))}</strong></div><div><small>Necesario por mes</small><strong>${p.requiredMonthly !== null ? h(currency(p.requiredMonthly)) : 'Fecha cerrada'}</strong></div></div>
    <div class="scenario"><label class="field">Aporte mensual para simular<input data-scenario="${h(goal.id)}" inputmode="decimal" maxlength="12" value="${h(scenario)}" placeholder="Ej. 500,00"></label><output data-scenario-result="${h(goal.id)}" aria-live="polite"></output></div>
    <div class="actions"><button class="btn primary" data-action="new-move" data-kind="saving_in" data-goal="${h(goal.id)}">Registrar aporte</button><button class="btn" data-action="new-move" data-kind="saving_out" data-goal="${h(goal.id)}">Registrar retiro</button></div></article>`;
  }).join('') : empty('Aún no hay metas', 'Crea una meta con un monto y una fecha límite.')}</div>`;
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

export function settingsPage({ data, mode, user, syncError }) {
  const demo = mode === 'demo';
  const owner = data.household.owner_id === user.id;
  return `${heading('Ajustes', 'Administra los perfiles y tus copias de respaldo.')}
  <div class="half"><section class="card card-body stack"><div><h2>${h(data.household.name)}</h2><p class="hint">${data.members.length} de 2 perfiles</p></div>
  <ul class="clean-list">${data.members.map(member => `<li class="record-line"><strong>${h(member.display_name)}</strong><span class="pill">${data.household.owner_id === member.user_id ? 'Propietario' : 'Miembro'}</span></li>`).join('')}</ul>
  <div class="actions">${!demo ? '<button class="btn" data-action="edit-profile">Editar mi nombre</button>' : ''}${!demo && owner && data.members.length === 1 ? '<button class="btn primary" data-action="invite">Crear invitación</button>' : ''}<button class="link-button" data-action="exit">${demo ? 'Salir de la prueba' : 'Cerrar sesión'}</button></div></section>
  <section class="card card-body stack"><div><h2>Historial y respaldo</h2><p class="hint">Descarga tus movimientos o un respaldo de los registros, metas, inversiones y presupuestos.</p></div>
  <div class="actions"><button class="btn" data-action="export-all">Exportar CSV</button><button class="btn" data-action="backup">Descargar respaldo</button>${demo ? '<button class="btn primary" data-action="connection-entry">Conectar Supabase</button>' : '<button class="btn primary" data-action="import">Importar historial</button>'}</div></section>
  ${!demo ? `<section class="card card-body"><div class="card-head"><div><h2>Conexión</h2><p>${syncError ? 'Revisa el estado de tu proyecto y vuelve a intentar.' : 'Los cambios del hogar se sincronizan con Supabase.'}</p></div><button class="btn" data-action="reload">Actualizar</button></div></section>` : ''}</div>`;
}
