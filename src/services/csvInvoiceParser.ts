import { FoodBatchItem, Store } from '../types';
import { validateFoodSafety } from '../algorithms/packing';
import { detectCategoryAndTags } from './aiParser';

export interface CsvParseResult {
  items: FoodBatchItem[];
  skippedRows: number;
  detectedDelimiter: ';' | ',' | '\t';
}

/** Реалистичный пример вечерней выгрузки списаний (формат 1С / SAP магазина X5) */
export const SAMPLE_STORE_CSV = [
  'Наименование;Количество;Ед;Вес_кг;Остаток_ч',
  'Батон нарезной свежий;8;шт;0,4;3,5',
  'Яблоки сезонные фасованные;6;кг;1,0;18',
  'Гречка ядрица 800г;5;пач;0,8;72',
  'Йогурт натуральный без сахара;6;шт;0,35;6',
  'Сырое филе курицы охлаждённое;3;кг;1,0;5',
  'Творог просроченный 5%;4;уп;0,2;0',
].join('\n');

function detectDelimiter(headerLine: string): ';' | ',' | '\t' {
  const semi = (headerLine.match(/;/g) ?? []).length;
  const tab = (headerLine.match(/\t/g) ?? []).length;
  const comma = (headerLine.match(/,/g) ?? []).length;
  if (semi >= comma && semi >= tab && semi > 0) return ';';
  if (tab > comma && tab > 0) return '\t';
  return ',';
}

function splitCsvRow(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseRuNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, '').replace(',', '.');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function normalizeUnit(raw: string | undefined): string {
  const u = (raw ?? '').trim().toLowerCase().replace(/\.$/, '');
  if (!u) return 'шт';
  if (u.startsWith('пач')) return 'пач';
  if (u.startsWith('бут')) return 'бут';
  if (u.startsWith('уп')) return 'уп';
  if (u.startsWith('сет')) return 'сет';
  if (u === 'кг' || u === 'kg') return 'кг';
  if (u === 'л' || u === 'l') return 'л';
  return u.slice(0, 8);
}

/**
 * Локальный браузерный парсер CSV-выгрузок магазина (1С / SAP / Excel, zero-backend, zero-PII).
 * Поддерживает разделители `;`, `,`, `\t`, русские десятичные запятые и заголовки на RU/EN.
 * К каждой строке строго применяет детерминированный валидатор безопасности и холодовой цепи X5.
 */
export function parseStoreCsv(
  csvText: string,
  defaultStoreId: string,
  stores: Store[] = []
): CsvParseResult {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rawLines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) {
    return { items: [], skippedRows: 0, detectedDelimiter: ';' };
  }

  const delimiter = detectDelimiter(rawLines[0]);
  const firstCols = splitCsvRow(rawLines[0], delimiter).map((c) => c.toLowerCase());

  const hasHeader = firstCols.some((c) =>
    /наименован|товар|позиц|name|product|title|количеств|qty|срок|остаток|ttl/i.test(c)
  );

  const findCol = (pattern: RegExp, fallback: number): number => {
    if (!hasHeader) return fallback;
    const idx = firstCols.findIndex((c) => pattern.test(c));
    return idx >= 0 ? idx : fallback;
  };

  const nameIdx = findCol(/наименован|товар|позиц|name|product|title/i, 0);
  const qtyIdx = findCol(/колич|кол-во|qty|count/i, 1);
  const unitIdx = findCol(/^ед|единиц|unit/i, 2);
  const weightIdx = findCol(/вес|масс|weight/i, 3);
  const ttlIdx = findCol(/остаток|срок|ttl|час|hours/i, 4);
  const storeColIdx = hasHeader
    ? firstCols.findIndex((c) => /магазин|площадк|store/i.test(c))
    : -1;

  const dataLines = hasHeader ? rawLines.slice(1) : rawLines;
  const items: FoodBatchItem[] = [];
  let skippedRows = 0;

  dataLines.forEach((line, idx) => {
    const cols = splitCsvRow(line, delimiter);
    const rawName = (cols[nameIdx] ?? '').trim();
    if (!rawName) {
      skippedRows++;
      return;
    }

    const parsedQty = parseRuNumber(cols[qtyIdx]);
    if (parsedQty !== null && parsedQty <= 0) {
      skippedRows++;
      return;
    }
    const quantity = Math.max(1, Math.round(parsedQty ?? 1));
    const unit = normalizeUnit(cols[unitIdx]);

    const { category, tags, defaultWeightKg } = detectCategoryAndTags(rawName);
    const parsedWeight = parseRuNumber(cols[weightIdx]);
    let weightKgPerUnit =
      parsedWeight !== null && parsedWeight > 0
        ? Number(parsedWeight.toFixed(2))
        : unit === 'кг' || unit === 'л'
          ? 1.0
          : defaultWeightKg;

    if (parsedWeight === null && unit !== 'кг' && unit !== 'л') {
      const gramMatch = rawName.match(/(\d+)\s*г/i);
      if (gramMatch) {
        weightKgPerUnit = Number((parseInt(gramMatch[1], 10) / 1000).toFixed(2));
      }
    }

    const parsedTtl = parseRuNumber(cols[ttlIdx]);
    const ttlHours = parsedTtl !== null ? parsedTtl : 8;

    let resolvedStoreId = defaultStoreId;
    if (storeColIdx >= 0 && cols[storeColIdx]) {
      const target = cols[storeColIdx].toLowerCase();
      const matched = stores.find(
        (s) =>
          s.id.toLowerCase() === target ||
          s.name.toLowerCase().includes(target) ||
          s.chain.toLowerCase() === target
      );
      if (matched) resolvedStoreId = matched.id;
    }

    const storeObj = stores.find((s) => s.id === resolvedStoreId);
    const item: FoodBatchItem = {
      id: `csv-${Date.now()}-${idx}`,
      storeId: resolvedStoreId,
      name: rawName.charAt(0).toUpperCase() + rawName.slice(1),
      category,
      quantity,
      unit,
      weightKgPerUnit,
      ttlHours,
      tags,
    };

    const rejectedReason = validateFoodSafety(item, storeObj);
    if (rejectedReason) {
      item.rejectedReason = rejectedReason;
    }

    items.push(item);
  });

  return { items, skippedRows, detectedDelimiter: delimiter };
}
