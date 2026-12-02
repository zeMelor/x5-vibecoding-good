import { describe, expect, it } from 'vitest';
import {
  buildFreshGs1DemoText,
  formatGs1Date,
  parseGs1ChunkToItem,
  parseGs1DataMatrix,
} from '../gs1Parser';
import { parseInvoiceText } from '../aiParser';
import { INITIAL_STORES } from '../../data/mockData';

describe('gs1Parser (сканирование кодов маркировки «Честный ЗНАК» GS1 DataMatrix)', () => {
  const fixedNow = new Date(2026, 11, 2, 16, 0, 0); // 2026-12-02 16:00

  it('разбирает скобочный формат GS1 (01)GTIN(21)SN(17)YYMMDD и точно считает остаток часов', () => {
    const parsed = parseGs1DataMatrix('(01)04607025392412(21)X5A109(17)261202', fixedNow);
    expect(parsed).not.toBeNull();
    expect(parsed!.gtin).toBe('04607025392412');
    expect(parsed!.serial).toBe('X5A109');
    expect(parsed!.expiryDateIso).toBe('2026-12-02');
    expect(parsed!.ttlHours).toBeCloseTo(8, 0);
  });

  it('разбирает сырой вывод ТСД-сканера с GS-разделителем (\\u001d)', () => {
    const rawScan = '010460706500112821ABC987\u001d17261204';
    const parsed = parseGs1DataMatrix(rawScan, fixedNow);
    expect(parsed).not.toBeNull();
    expect(parsed!.gtin).toBe('04607065001128');
    expect(parsed!.expiryDateIso).toBe('2026-12-04');
    expect(parsed!.ttlHours).toBeGreaterThan(48);
  });

  it('возвращает ttlHours = 0 для просроченного кода маркировки (дата в прошлом)', () => {
    const expired = parseGs1DataMatrix('(01)04607114830214(21)EXP1(17)261201', fixedNow);
    expect(expired).not.toBeNull();
    expect(expired!.ttlHours).toBe(0);
  });

  it('возвращает null для невалидной даты или не-GS1 строки', () => {
    expect(parseGs1DataMatrix('(01)04607114830214(17)260231', fixedNow)).toBeNull();
    expect(parseGs1DataMatrix('6 батонов до 3ч', fixedNow)).toBeNull();
  });

  it('parseGs1ChunkToItem подставляет товар из справочника X5, проверяет регламент и холод. цепь', () => {
    const darkstore = INITIAL_STORES.find((s) => s.hasColdChain)!;
    const pyaterochka = INITIAL_STORES.find((s) => !s.hasColdChain)!;

    const okInDarkstore = parseGs1ChunkToItem(
      '6x (01)04607025392412(21)X5A109(17)261202',
      darkstore.id,
      0,
      darkstore,
      fixedNow
    )!;
    expect(okInDarkstore.quantity).toBe(6);
    expect(okInDarkstore.category).toBe('dairy');
    expect(okInDarkstore.name).toContain('Йогурт');
    expect(okInDarkstore.name).toContain('[ЧЗ]');
    expect(okInDarkstore.rejectedReason).toBeUndefined();

    const blockedInSmallRetail = parseGs1ChunkToItem(
      '6x (01)04607025392412(21)X5A109(17)261202',
      pyaterochka.id,
      1,
      pyaterochka,
      fixedNow
    )!;
    expect(blockedInSmallRetail.rejectedReason).toMatch(/холодовая цепь/i);
  });

  it('parseGs1ChunkToItem автоматически блокирует просроченный DataMatrix по TTL <= 0', () => {
    const darkstore = INITIAL_STORES.find((s) => s.hasColdChain)!;
    const expired = parseGs1ChunkToItem(
      '3x (01)04607114830214(21)X5T881(17)261201',
      darkstore.id,
      0,
      darkstore,
      fixedNow
    )!;
    expect(expired.ttlHours).toBe(0);
    expect(expired.rejectedReason).toMatch(/истёкший срок/i);
  });

  it('formatGs1Date форматирует дату в 6-значный формат YYMMDD', () => {
    expect(formatGs1Date(new Date(2026, 11, 5))).toBe('261205');
    expect(formatGs1Date(new Date(2027, 0, 9))).toBe('270109');
  });

  it('buildFreshGs1DemoText + parseInvoiceText разбирает смешанный скан ТСД и текст даркстора (4 позиции)', () => {
    const darkstore = INITIAL_STORES.find((s) => s.chain === 'Даркстор X5')!;
    const demoText = buildFreshGs1DemoText();
    const items = parseInvoiceText(demoText, darkstore.id, darkstore);

    expect(items).toHaveLength(4);
    expect(items[0].rejectedReason).toBeUndefined();
    expect(items[1].rejectedReason).toBeUndefined();
    expect(items[1].ttlHours).toBeGreaterThanOrEqual(24); // запас >= 24 ч -> уценка -30% или фонд
    expect(items[2].rejectedReason).toMatch(/истёкший срок/i); // вчерашний код -> просрочка
    expect(items[3].rejectedReason).toBeUndefined(); // помятая герметичная коробка гречки допущена
  });
});
