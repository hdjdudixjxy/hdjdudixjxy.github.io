import { activeRows, amountOf, catLabel, kinds, methods, moveLabel, totals, validDate } from './model.js?v=10';
import { orderMovements, personName, sorted } from './views.js?v=10';

const FORMAT = 'saldo-claro/1';
const MAX_FILE_SIZE = 45 * 1024 * 1024;

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  const text = String(value ?? '');
  const protectedText = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${protectedText.replaceAll('"', '""')}"`;
}

export function exportCsv(data, rows, filtered = false, order) {
  const headers = ['Fecha', 'Tipo', 'Categoría', 'Subcategoría', 'Concepto', 'Comercio', 'Monto PEN', 'Medio', 'Origen', 'Destino', 'Persona', 'Registró', 'Descripción', 'Inversión', 'Meta', 'Agrupado', 'Estado', 'Archivo de origen', 'Fila de origen', 'Fecha original'];
  const ordered = order ? orderMovements(data, rows, order) : sorted(rows);
  const lines = ordered.map(row => [
    row.happened_on, kinds[row.kind], catLabel(row.category), row.subcategory, moveLabel(row), row.merchant, (amountOf(row) / 100).toFixed(2),
    methods[row.method]?.[0], row.instrument, row.destination, personName(data, row.person_id), personName(data, row.recorded_by), row.note,
    data.projects.find(item => item.id === row.project_id)?.name, data.goals.find(item => item.id === row.goal_id)?.name,
    row.is_aggregate ? 'Sí' : 'No', row.voided ? 'Anulado' : 'Vigente', row.source_meta?.file, row.source_meta?.row, row.source_meta?.original_date,
  ]);
  download(filtered ? 'movimientos-filtrados.csv' : 'movimientos-del-hogar.csv', '\uFEFF' + [headers, ...lines].map(row => row.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}

export function exportBackup(data) {
  const { household, goals, projects, budgets, moves } = data;
  const goalKeys = new Map(goals.map(row => [row.id, row.source_key]));
  const projectKeys = new Map(projects.map(row => [row.id, row.source_key]));
  const payload = {
    format: FORMAT, source: household.name, exported_at: new Date().toISOString(),
    projects: projects.map(({ source_key, name, note }) => ({ source_key, name, note })),
    goals: goals.map(({ source_key, name, target_cents, starts_on, target_on, note }) => ({ source_key, name, target_cents, starts_on, target_on, note })),
    budgets: budgets.map(({ month, category, limit_cents }) => ({ month, category, limit_cents })),
    moves: moves.map(({ id, household_id, created_at, updated_at, recorded_by, version, goal_id, project_id, ...fields }) => ({
      ...fields, goal_key: goalKeys.get(goal_id), project_key: projectKeys.get(project_id),
    })),
  };
  download('respaldo-buen-fondo.json', JSON.stringify(payload, null, 2), 'application/json');
}

function validKey(value) { return typeof value === 'string' && value.length > 0 && value.length <= 160; }

export async function readImport(file) {
  if (!file) throw new Error('Selecciona el archivo de historial en formato JSON.');
  if (file.size > MAX_FILE_SIZE) throw new Error('Selecciona un archivo de hasta 45 MB.');
  let payload;
  try { payload = JSON.parse((await file.text()).replace(/^\uFEFF/, '')); } catch { throw new Error('No se pudo leer el archivo JSON.'); }
  if (payload?.format !== FORMAT || !['moves', 'projects', 'goals', 'budgets'].every(key => Array.isArray(payload[key]))) throw new Error('El archivo no tiene el formato de importación de Buen Fondo.');
  if (payload.moves.length > 50000) throw new Error('El archivo contiene más de 50 000 movimientos.');
  const keys = new Set();
  for (const row of payload.moves) {
    if (!row || !validKey(row.source_key) || keys.has(row.source_key)) throw new Error('El archivo contiene claves de movimiento vacías o repetidas.');
    keys.add(row.source_key);
    if (!Object.hasOwn(kinds, row.kind) || !Number.isSafeInteger(row.amount_cents) || row.amount_cents < 1 || row.amount_cents > 99999999999) throw new Error('Revisa los tipos y los montos del archivo.');
    if (row.happened_on != null && !validDate(row.happened_on)) throw new Error('Revisa las fechas del archivo antes de importarlo.');
  }
  return payload;
}

export function importStats(payload, previousRecords) {
  const known = new Set(previousRecords.map(row => row.source_key));
  const rows = activeRows(payload.moves);
  return {
    count: payload.moves.length, existing: payload.moves.filter(row => known.has(row.source_key)).length,
    output: totals(rows).out, income: totals(rows).income,
    undated: rows.filter(row => !row.happened_on).length, aggregate: rows.filter(row => row.is_aggregate).length,
  };
}
