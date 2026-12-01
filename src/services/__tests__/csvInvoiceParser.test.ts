import { describe, expect, it } from 'vitest';
import { parseStoreCsv, SAMPLE_STORE_CSV } from '../csvInvoiceParser';
import { INITIAL_STORES } from '../../data/mockData';

describe('parseStoreCsv (локальный импорт выгрузок 1С / SAP / Excel)', () => {
  it('корректно разбирает SAMPLE_STORE_CSV с точкой с запятой, русскими запятыми и контролем X5', () => {
    const pyaterochka = INITIAL_STORES.find((s) => s.chain === 'Пятёрочка')!;
    const res = parseStoreCsv(SAMPLE_STORE_CSV, pyaterochka.id, INITIAL_STORES);

    expect(res.detectedDelimiter).toBe(';');
    expect(res.skippedRows).toBe(0);
    expect(res.items).toHaveLength(6);

    // Батон, яблоки, гречка — допущены
    expect(res.items[0].rejectedReason).toBeUndefined();
    expect(res.items[0].weightKgPerUnit).toBe(0.4);
    expect(res.items[0].ttlHours).toBe(3.5);
    expect(res.items[1].category).toBe('produce');
    expect(res.items[2].unit).toBe('пач');

    // Йогурт в Пятёрочке без термозоны, сырая курица и просрочка TTL=0 — отклонены
    expect(res.items[3].rejectedReason).toMatch(/холодовая цепь/i);
    expect(res.items[4].rejectedReason).toMatch(/сырое мясо/i);
    expect(res.items[5].rejectedReason).toMatch(/истёкший срок/i);
  });

  it('допускает молочную продукцию из CSV, если выбран магазин с термозоной (Даркстор X5)', () => {
    const darkstore = INITIAL_STORES.find((s) => s.hasColdChain)!;
    const res = parseStoreCsv(SAMPLE_STORE_CSV, darkstore.id, INITIAL_STORES);
    const yogurt = res.items.find((i) => /йогурт/i.test(i.name))!;
    expect(yogurt.rejectedReason).toBeUndefined();
  });

  it('убирает UTF-8 BOM и поддерживает кавычки с запятой внутри значения', () => {
    const csv = '\uFEFFname,qty,unit,weight,ttl\n"Хлеб, нарезной",4,шт,0.4,5\n"Яблоки, 1 кг",3,кг,1,12';
    const res = parseStoreCsv(csv, 'store-1', INITIAL_STORES);

    expect(res.detectedDelimiter).toBe(',');
    expect(res.items).toHaveLength(2);
    expect(res.items[0].name).toBe('Хлеб, нарезной');
    expect(res.items[0].quantity).toBe(4);
  });

  it('поддерживает табуляцию (TSV из Excel / буфера обмена)', () => {
    const tsv = 'Товар\tКол-во\tЕд\tВес\tСрок_ч\nМорковь мытая\t5\tкг\t1,0\t24';
    const res = parseStoreCsv(tsv, 'store-1', INITIAL_STORES);

    expect(res.detectedDelimiter).toBe('\t');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].category).toBe('produce');
    expect(res.items[0].ttlHours).toBe(24);
  });

  it('работает с CSV без строки заголовков (позиционный разбор)', () => {
    const headless = 'Гречка ядрица 800г;6;пач;0,8;48\nБананы спелые;4;кг;1;8';
    const res = parseStoreCsv(headless, 'store-1', INITIAL_STORES);

    expect(res.items).toHaveLength(2);
    expect(res.items[0].name).toBe('Гречка ядрица 800г');
    expect(res.items[1].category).toBe('produce');
  });

  it('распознаёт колонку «Магазин» и привязывает строки к разным точкам X5', () => {
    const csv = [
      'Наименование;Количество;Ед;Вес_кг;Остаток_ч;Магазин',
      'Кефир 2.5%;3;л;1;6;Даркстор X5',
      'Кефир 2.5%;3;л;1;6;Пятёрочка',
    ].join('\n');

    const res = parseStoreCsv(csv, 'store-1', INITIAL_STORES);
    expect(res.items[0].storeId).toBe('store-3');
    expect(res.items[0].rejectedReason).toBeUndefined();
    expect(res.items[1].storeId).toBe('store-1');
    expect(res.items[1].rejectedReason).toMatch(/холодовая цепь/i);
  });

  it('пропускает пустые строки и строки с нулевым/отрицательным количеством', () => {
    const csv = 'Наименование;Количество;Ед\n;5;шт\nЯблоки;0;кг\nГруши;-2;кг\nБатон;3;шт';
    const res = parseStoreCsv(csv, 'store-1', INITIAL_STORES);

    expect(res.skippedRows).toBe(3);
    expect(res.items).toHaveLength(1);
    expect(res.items[0].name).toBe('Батон');
  });

  it('извлекает вес из граммов в названии, если колонка веса отсутствует', () => {
    const csv = 'Наименование;Количество;Ед\nОвсяные хлопья 500г;4;пач';
    const res = parseStoreCsv(csv, 'store-1', INITIAL_STORES);

    expect(res.items[0].weightKgPerUnit).toBe(0.5);
    expect(res.items[0].ttlHours).toBe(8);
  });

  it('возвращает пустой результат для пустого файла', () => {
    const res = parseStoreCsv('   \n\n  ', 'store-1', INITIAL_STORES);
    expect(res.items).toEqual([]);
    expect(res.skippedRows).toBe(0);
  });
});
