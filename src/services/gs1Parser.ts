import { FoodBatchItem, Store } from '../types';
import { validateFoodSafety } from '../algorithms/packing';
import { detectCategoryAndTags } from './aiParser';

export interface Gs1CatalogEntry {
  name: string;
  unit: string;
  weightKgPerUnit: number;
}

/** Справочник демонстрационных GTIN товаров X5 для разбора кодов маркировки «Честный ЗНАК» */
export const X5_GTIN_CATALOG: Record<string, Gs1CatalogEntry> = {
  '04607025392412': {
    name: 'Йогурт натуральный без сахара, 350 г',
    unit: 'шт',
    weightKgPerUnit: 0.35,
  },
  '04607065001128': {
    name: 'Молоко пастеризованное 2,5%, 1 л',
    unit: 'л',
    weightKgPerUnit: 1.0,
  },
  '04600682004519': {
    name: 'Кефир 2,5% свежий, 900 г',
    unit: 'бут',
    weightKgPerUnit: 0.9,
  },
  '04607114830214': {
    name: 'Творог 5% классический, 200 г',
    unit: 'уп',
    weightKgPerUnit: 0.2,
  },
  '04601234567893': {
    name: 'Сыр полутвёрдый фасованный, 250 г',
    unit: 'уп',
    weightKgPerUnit: 0.25,
  },
};

export interface ParsedGs1Code {
  gtin: string;
  serial?: string;
  expiryDateIso: string;
  ttlHours: number;
}

/** Форматирует дату в стандарт GS1 AI (17) YYMMDD */
export function formatGs1Date(date: Date): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

/**
 * Разбирает строку маркировки GS1 DataMatrix («Честный ЗНАК»):
 * поддерживает формат со скобками `(01)04607025392412(21)SN123(17)261204`
 * и сырой вывод ТСД-сканера `010460702539241221SN123\u001d17261204`.
 */
export function parseGs1DataMatrix(raw: string, now: Date = new Date()): ParsedGs1Code | null {
  const bracketed = raw.match(/\(01\)(\d{14})(?:\(21\)([^\s(]+))?.*?\(17\)(\d{6})/);
  const rawScan = raw.match(/(?:^|[\s:;])01(\d{14})(?:21([^\s\u001d]{1,20}))?[\u001d\s]*17(\d{6})(?:$|[\s,;])/);

  const match = bracketed ?? rawScan;
  if (!match) return null;

  const gtin = match[1];
  const serial = match[2];
  const yymmdd = match[3];

  const yy = parseInt(yymmdd.slice(0, 2), 10);
  const mm = parseInt(yymmdd.slice(2, 4), 10);
  const dd = parseInt(yymmdd.slice(4, 6), 10);

  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;

  const fullYear = 2000 + yy;
  const expiryEndOfDay = new Date(fullYear, mm - 1, dd, 23, 59, 0, 0);
  if (
    expiryEndOfDay.getFullYear() !== fullYear ||
    expiryEndOfDay.getMonth() !== mm - 1 ||
    expiryEndOfDay.getDate() !== dd
  ) {
    return null;
  }

  const diffHours = (expiryEndOfDay.getTime() - now.getTime()) / (1000 * 60 * 60);
  const ttlHours = diffHours <= 0 ? 0 : Number(Math.max(0.5, diffHours).toFixed(1));
  const expiryDateIso = `${fullYear}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;

  return { gtin, serial, expiryDateIso, ttlHours };
}

/**
 * Преобразует строку со сканом «Честного знака» (опционально с количеством вроде `6x` / `4 шт`)
 * в полноценную позицию FoodBatchItem с автоматическим контролем регламента X5.
 */
export function parseGs1ChunkToItem(
  chunk: string,
  storeId: string,
  idx: number,
  store?: Store,
  now: Date = new Date()
): FoodBatchItem | null {
  const gs1 = parseGs1DataMatrix(chunk, now);
  if (!gs1) return null;

  const qtyMatch = chunk.match(/^\s*(\d+)\s*(?:x|×|шт|уп|бут|пач|л)?\s+/i);
  const quantity = qtyMatch ? Math.max(1, parseInt(qtyMatch[1], 10)) : 1;

  const catalogEntry = X5_GTIN_CATALOG[gs1.gtin];
  // Извлекаем опциональное текстовое пояснение после DataMatrix, если оно есть
  const trailingLabel = chunk
    .replace(/^\s*\d+\s*(?:x|×|шт|уп|бут|пач|л)?\s+/i, '')
    .replace(/\(01\)\d{14}(?:\(21\)[^\s(]+)?\s*\(17\)\d{6}/, '')
    .replace(/01\d{14}(?:21[^\s\u001d]{1,20})?[\u001d\s]*17\d{6}/, '')
    .replace(/^[\s\-–:|]+/, '')
    .trim();

  const baseName = trailingLabel || catalogEntry?.name || `Товар GTIN ${gs1.gtin}`;
  const { category, tags, defaultWeightKg } = detectCategoryAndTags(baseName);

  const item: FoodBatchItem = {
    id: `gs1-${Date.now()}-${idx}`,
    storeId,
    name: `${baseName} [ЧЗ]`,
    category,
    quantity,
    unit: catalogEntry?.unit ?? 'шт',
    weightKgPerUnit: catalogEntry?.weightKgPerUnit ?? defaultWeightKg,
    ttlHours: gs1.ttlHours,
    tags,
  };

  const rejectedReason = validateFoodSafety(item, store);
  if (rejectedReason) {
    item.rejectedReason = rejectedReason;
  }

  return item;
}

/** Генерирует актуальный пример сканов ТСД («Честный ЗНАК») относительно текущей даты */
export function buildFreshGs1DemoText(now: Date = new Date()): string {
  const sameDayOrNext = new Date(now);
  if (now.getHours() >= 20) {
    sameDayOrNext.setDate(sameDayOrNext.getDate() + 1);
  }
  const inTwoDays = new Date(now);
  inTwoDays.setDate(inTwoDays.getDate() + 2);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  return [
    `6x (01)04607025392412(21)X5A109(17)${formatGs1Date(sameDayOrNext)}`,
    `4x (01)04607065001128(21)X5M442(17)${formatGs1Date(inTwoDays)}`,
    `3x (01)04607114830214(21)X5T881(17)${formatGs1Date(yesterday)}`,
    '5 пачек гречки 800г (помята коробка · герметично) до 18ч',
  ].join('\n');
}
