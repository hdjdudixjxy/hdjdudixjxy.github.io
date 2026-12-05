export const categories = {
  alimentacion: ['Alimentación', ['Supermercado y mercado', 'Restaurantes y cafeterías', 'Postres y bebidas', 'Agua y abarrotes', 'Delivery']],
  hogar: ['Hogar', ['Utensilios y menaje de cocina', 'Electrodomésticos', 'Repuestos y mantenimiento', 'Herramientas y mejoras', 'Limpieza y organización', 'Muebles y decoración']],
  vivienda: ['Vivienda y servicios', ['Alquiler', 'Luz, agua y gas', 'Internet y telefonía', 'Mantenimiento']],
  transporte: ['Transporte y movilidad', ['Taxi y aplicaciones', 'Transporte público', 'Combustible', 'Mantenimiento vehicular', 'Estacionamientos y peajes']],
  viajes: ['Viajes', ['Pasajes', 'Alojamiento', 'Actividades de viaje', 'Gastos de viaje']],
  compras: ['Compras', ['Pedidos en línea', 'Compras varias', 'Accesorios']],
  tecnologia: ['Tecnología', ['Audio y accesorios', 'Computación y repuestos', 'Energía y carga', 'Equipos y dispositivos', 'Aplicaciones y suscripciones']],
  vestimenta: ['Ropa y accesorios', ['Ropa deportiva', 'Ropa íntima y pijamas', 'Joyería', 'Calzado', 'Ropa de uso diario']],
  regalos: ['Regalos y celebraciones', ['Detalles y manualidades', 'Flores y arreglos', 'Tortas y postres', 'Regalos y accesorios', 'Joyería de regalo', 'Celebraciones']],
  ocio: ['Ocio y entretenimiento', ['Conciertos y entradas', 'Salidas', 'Deporte y aficiones', 'Suscripciones']],
  mascotas: ['Mascotas', ['Alimento y accesorios', 'Productos y salud animal', 'Veterinaria', 'Cuidado mixto']],
  salud: ['Salud y bienestar', ['Consultas', 'Medicamentos', 'Análisis', 'Actividad física y bienestar', 'Cuidado personal']],
  educacion: ['Educación', ['Universidad y matrícula', 'Cursos y formación', 'Libros y materiales', 'Herramientas e instrumentos']],
  tramites: ['Trámites y documentación', ['Licencia de conducir', 'Documentos y certificados', 'Otros trámites']],
  seguridad: ['Seguridad', ['Protección personal', 'Calzado de protección', 'Seguridad del hogar']],
  finanzas: ['Comisiones y deudas', ['Comisiones e intereses', 'Seguros', 'Obligaciones financieras']],
  familia: ['Familia y apoyo', ['Apoyo familiar', 'Donaciones']],
  ingresos: ['Ingresos', ['Sueldo', 'Servicios y trabajos', 'Ventas', 'Reembolsos', 'Otros ingresos']],
  inversion: ['Inversión', ['Equipo y activos', 'Ventas y ganancias', 'Materiales y operación', 'Mantenimiento', 'Pérdidas y otros costos']],
  ahorro: ['Ahorro', ['Aporte', 'Retiro']],
  transferencia: ['Transferencias', ['Entre cuentas', 'Pago de tarjeta']],
  otros: ['Otros', ['Gastos generales', 'Sin clasificar']],
};

export const methods = {
  cash: ['Efectivo', ['Efectivo']],
  card: ['Tarjeta', ['BCP Ahorros', 'BCP Gold Crédito', 'Scotiabank', 'Interbank', 'Otra tarjeta']],
  wallet: ['Billetera digital', ['Yape', 'Plin', 'SIP', 'Dale', 'Otra billetera']],
  bank: ['Transferencia bancaria', ['BCP Ahorros', 'Scotiabank', 'Interbank', 'Otra cuenta']],
  other: ['Otro medio', []],
  unknown: ['Por confirmar', []],
};

export const kinds = {
  expense: 'Gasto', income: 'Ingreso', transfer: 'Transferencia interna',
  saving_in: 'Aporte a ahorro', saving_out: 'Retiro de ahorro',
  investment_capital: 'Compra de inversión', investment_income: 'Ingreso de inversión',
  investment_cost: 'Costo o pérdida de inversión',
};

export const outgoing = new Set(['expense', 'investment_capital', 'investment_cost']);
export const incoming = new Set(['income', 'investment_income']);
export const saving = new Set(['saving_in', 'saving_out']);
export const investing = new Set(['investment_capital', 'investment_income', 'investment_cost']);
export const expenseCategories = Object.keys(categories).filter(key => !['ingresos', 'inversion', 'ahorro', 'transferencia'].includes(key));
export const allInstruments = [...new Set(Object.values(methods).flatMap(([, items]) => items))];
export const currency = cents => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 }).format((Number(cents) || 0) / 100);
export const compactMoney = cents => `S/ ${new Intl.NumberFormat('es-PE', { notation: 'compact', maximumFractionDigits: 1 }).format(cents / 100)}`;
const dateFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'UTC' });
const limaFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' });
export const today = () => {
  const parts = Object.fromEntries(limaFormat.formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
export const showDate = value => value ? dateFormat.format(new Date(`${value}T00:00:00Z`)) : 'Sin fecha';

export function parseMoney(value) {
  const raw = String(value ?? '').trim();
  if (!/^\d{1,9}(?:[.,]\d{1,2})?$/.test(raw)) return null;
  const [soles, fraction = ''] = raw.split(/[.,]/);
  const cents = Number(soles) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01') return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

export const catLabel = key => categories[key]?.[0] ?? 'Otros';
export const moveLabel = row => row.concept || (row.category === 'otros' ? 'Otros' : kinds[row.kind]);
export const methodLabel = row => row.instrument || methods[row.method]?.[0] || 'Por confirmar';
export const amountOf = row => Number(row.amount_cents);
export const activeRows = moves => moves.filter(row => !row.voided);

export function totals(rows) {
  const result = { income: 0, expense: 0, investment: 0, saved: 0, net: 0, out: 0 };
  for (const row of activeRows(rows)) {
    const amount = amountOf(row);
    if (incoming.has(row.kind)) result.income += amount;
    if (row.kind === 'expense') result.expense += amount;
    if (outgoing.has(row.kind) && row.kind !== 'expense') result.investment += amount;
    if (saving.has(row.kind)) result.saved += row.kind === 'saving_in' ? amount : -amount;
  }
  result.out = result.expense + result.investment;
  result.net = result.income - result.out;
  return result;
}

export function savingsTotals(rows) {
  let deposits = 0;
  let withdrawals = 0;
  for (const row of activeRows(rows)) {
    if (row.kind === 'saving_in') deposits += amountOf(row);
    if (row.kind === 'saving_out') withdrawals += amountOf(row);
  }
  return { deposits, withdrawals, balance: deposits - withdrawals };
}

export function filterRows(rows, filters) {
  const normalize = str => String(str ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const term = normalize(filters.query).trim();
  return rows.filter(row => {
    if (row.voided && !filters.voided) return false;
    if (filters.period === 'undated' && row.happened_on) return false;
    if (filters.period !== 'all' && filters.period !== 'undated' && !row.happened_on?.startsWith(filters.period)) return false;
    if (filters.flow === 'out' && !outgoing.has(row.kind)) return false;
    if (filters.flow === 'in' && !incoming.has(row.kind)) return false;
    if (filters.flow === 'saving' && !saving.has(row.kind)) return false;
    if (filters.kind && row.kind !== filters.kind) return false;
    if (filters.category && row.category !== filters.category) return false;
    if (filters.subcategory && row.subcategory !== filters.subcategory) return false;
    if (filters.method && row.method !== filters.method) return false;
    if (filters.instrument && row.instrument !== filters.instrument) return false;
    if (filters.project && row.project_id !== filters.project) return false;
    if (filters.person && (row.person_id || 'family') !== filters.person) return false;
    if (filters.review === 'review' && !needsReview(row)) return false;
    if (filters.review === 'aggregate' && !row.is_aggregate) return false;
    if (filters.review === 'imported' && !row.source_meta?.file) return false;
    return !term || normalize([row.concept, row.merchant, row.note, catLabel(row.category), row.subcategory, row.instrument].join(' ')).includes(term);
  });
}

export function needsReview(row) {
  return !row.happened_on || row.method === 'unknown' || row.is_aggregate || row.review_state === 'pending';
}

export function periodsFor(rows) {
  const years = [...new Set([today().slice(0, 4), ...rows.flatMap(row => row.happened_on ? [row.happened_on.slice(0, 4)] : [])])].sort().reverse();
  return [['all', 'Todo el historial'], ...years.map(year => [year, year]), ['undated', 'Sin fecha']];
}

export function monthKey(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function flowSeries(rows, period) {
  const dated = rows.filter(row => row.happened_on);
  if (period === 'undated') return [];
  if (period?.length === 7) return [{ key: period, label: period, ...totals(dated) }];
  const months = [...new Set(dated.map(row => row.happened_on.slice(0, 7)))].sort();
  if (!months.length && period === 'all') return [];
  const years = [...new Set(months.map(month => month.slice(0, 4)))];
  if (period === 'all' && years.length > 1) return years.map(year => ({ key: year, label: year, ...totals(dated.filter(row => row.happened_on.startsWith(year))) }));
  const year = period === 'all' ? (years[0] || today().slice(0, 4)) : period;
  const labels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return labels.map((label, index) => {
    const key = monthKey(year, index + 1);
    return { key, label, ...totals(dated.filter(row => row.happened_on.startsWith(key))) };
  });
}

export function categoryTotals(rows) {
  const totalsByCategory = new Map();
  for (const row of activeRows(rows)) {
    if (outgoing.has(row.kind)) totalsByCategory.set(row.category, (totalsByCategory.get(row.category) || 0) + amountOf(row));
  }
  return [...totalsByCategory].map(([key, amount]) => ({ key, label: catLabel(key), amount })).sort((a, b) => b.amount - a.amount);
}

function monthIndex(date) {
  const [year, month] = date.split('-').map(Number);
  return year * 12 + month - 1;
}

export function goalIncludesDate(goal, date) {
  return Boolean(date && date >= goal.starts_on && date <= goal.target_on);
}

export function goalProgress(goal, rows, asOf = today()) {
  const target = Number(goal.target_cents);
  const inPeriod = rows.filter(row => row.goal_id === goal.id && goalIncludesDate(goal, row.happened_on) && row.happened_on <= asOf);
  const saved = savingsTotals(inPeriod).balance;
  const remaining = Math.max(0, target - saved);
  const firstMonth = monthIndex(goal.starts_on);
  const lastMonth = monthIndex(goal.target_on);
  const currentMonth = monthIndex(asOf);
  const available = asOf > goal.target_on ? 0 : Math.max(0, lastMonth - Math.max(currentMonth, firstMonth) + 1);
  const elapsed = asOf < goal.starts_on ? 0 : Math.min(currentMonth, lastMonth) - firstMonth + 1;
  return {
    target, saved, remaining, available, percent: Math.round((saved / target) * 100),
    requiredMonthly: available ? Math.ceil(remaining / available) : null,
    actualMonthly: elapsed > 0 ? Math.round(saved / elapsed) : 0,
  };
}

export function investmentTotals(projectId, rows) {
  const metrics = { capital: 0, income: 0, costs: 0, net: 0 };
  for (const row of activeRows(rows).filter(item => item.project_id === projectId)) {
    if (row.kind === 'investment_capital') metrics.capital += amountOf(row);
    if (row.kind === 'investment_income') metrics.income += amountOf(row);
    if (row.kind === 'investment_cost') metrics.costs += amountOf(row);
  }
  metrics.net = metrics.income - metrics.costs - metrics.capital;
  return metrics;
}
