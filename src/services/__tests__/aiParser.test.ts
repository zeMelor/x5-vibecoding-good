import { describe, expect, it, vi } from 'vitest';
import { parseInvoiceSmart, parseInvoiceText } from '../aiParser';
import { INITIAL_STORES } from '../../data/mockData';

describe('parseInvoiceText (локальный AI-парсер накладных)', () => {
  it('извлекает веса, TTL, теги аллергенов и отсеивает запрещённые позиции', () => {
    const text =
      'Пятёрочка #412: 6 батонов до 3ч, 4 кг помидоров до 10ч, 5 пачек гречки 800г до 48ч, 2 кг сырой курицы до 5ч';
    const items = parseInvoiceText(text, 'store-1');

    expect(items).toHaveLength(4);

    expect(items[0].category).toBe('bread');
    expect(items[0].ttlHours).toBe(3);
    expect(items[0].tags).toContain('gluten');
    expect(items[0].rejectedReason).toBeUndefined();

    expect(items[1].category).toBe('produce');
    expect(items[1].weightKgPerUnit).toBe(1.0);

    expect(items[2].category).toBe('grocery');
    expect(items[2].weightKgPerUnit).toBe(0.8);

    expect(items[3].rejectedReason).toMatch(/сырое мясо/i);
  });

  it('поддерживает дробный TTL с точкой и запятой (до 3,5ч / до 2.5ч)', () => {
    const items = parseInvoiceText('3 батона до 3,5ч, 2 кг яблок до 2.5ч', 'store-1');
    expect(items[0].ttlHours).toBe(3.5);
    expect(items[1].ttlHours).toBe(2.5);
  });

  it('ставит TTL по умолчанию 8 ч, если срок не указан', () => {
    const items = parseInvoiceText('4 кг картофеля', 'store-1');
    expect(items[0].ttlHours).toBe(8);
  });

  it('нормализует единицы измерения (пач, бут, уп, сет, кг, л)', () => {
    const text =
      '3 пачек гречки 800г, 2 бутылок кефира, 4 упаковок печенья 300г, 2 сеток картофеля';
    const items = parseInvoiceText(text, 'store-2');
    expect(items.map((i) => i.unit)).toEqual(['пач', 'бут', 'уп', 'сет']);
    expect(items[0].weightKgPerUnit).toBe(0.8);
    expect(items[2].weightKgPerUnit).toBe(0.3);
  });

  it('распознаёт теги sugar, nuts, gluten и lactose у сладкой выпечки и молочки', () => {
    const text = '5 упаковок печенья с орехами до 12ч, 3 л молока до 6ч, 4 пачки макарон до 48ч';
    const items = parseInvoiceText(text, 'store-2');
    expect(items[0].category).toBe('sweet');
    expect(items[0].tags).toEqual(expect.arrayContaining(['nuts', 'sugar', 'gluten']));
    expect(items[1].category).toBe('dairy');
    expect(items[1].tags).toContain('lactose');
    expect(items[2].category).toBe('grocery');
    expect(items[2].tags).toContain('gluten');
  });

  it('применяет контроль холодовой цепи, когда передан объект магазина', () => {
    const pyaterochka = INITIAL_STORES.find((s) => !s.hasColdChain)!;
    const darkstore = INITIAL_STORES.find((s) => s.hasColdChain)!;

    const fromSmallRetail = parseInvoiceText('4 л молока до 6ч', pyaterochka.id, pyaterochka);
    const fromDarkstore = parseInvoiceText('4 л молока до 6ч', darkstore.id, darkstore);

    expect(fromSmallRetail[0].rejectedReason).toMatch(/холодовая цепь/i);
    expect(fromDarkstore[0].rejectedReason).toBeUndefined();
  });

  it('поддерживает разделители точкой с запятой и переносом строки', () => {
    const text = '3 кг яблок до 12ч;\n2 батона до 4ч\n5 пачек риса до 48ч';
    const items = parseInvoiceText(text, 'store-1');
    expect(items).toHaveLength(3);
  });

  it('НЕ вешает тег sugar на продукты с пометкой «без сахара»', () => {
    const items = parseInvoiceText('6 шт йогурт натуральный без сахара до 8ч', 'store-3');
    expect(items[0].category).toBe('dairy');
    expect(items[0].tags).toContain('lactose');
    expect(items[0].tags).not.toContain('sugar');
  });

  it('возвращает пустой массив для пустой или пробельной строки', () => {
    expect(parseInvoiceText('', 'store-1')).toEqual([]);
    expect(parseInvoiceText('   , ; \n ', 'store-1')).toEqual([]);
  });
});

describe('parseInvoiceSmart (гибридный LLM + defense-in-depth fallback)', () => {
  it('использует локальный движок при пустом API-ключе', async () => {
    const res = await parseInvoiceSmart('4 кг яблок до 12ч', 'store-1', { apiKey: '' });
    expect(res.engine).toBe('local');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].category).toBe('produce');
  });

  it('применяет детерминированный фильтр X5 даже если LLM пропустила алкоголь', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                items: [
                  {
                    name: 'Вино столовое красное',
                    category: 'grocery',
                    quantity: 2,
                    unit: 'бут',
                    weightKgPerUnit: 1.0,
                    ttlHours: 99,
                    tags: [],
                  },
                ],
              }),
            },
          },
        ],
      }),
    });

    const res = await parseInvoiceSmart(
      '2 бутылки вина',
      'store-2',
      { apiKey: 'test-key', baseUrl: 'https://example.test/v1', model: 'gpt-4o-mini' },
      mockFetch as unknown as typeof fetch
    );

    expect(res.engine).toBe('llm');
    expect(res.items[0].rejectedReason).toMatch(/алкогол/i);
  });

  it('применяет детерминированный контроль холодовой цепи и добирает теги поверх ответа LLM', async () => {
    const pyaterochka = INITIAL_STORES.find((s) => !s.hasColdChain)!;
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                items: [
                  {
                    name: 'Кефир 2.5%',
                    category: 'invalid_category',
                    quantity: 3,
                    unit: 'л',
                    weightKgPerUnit: 1.0,
                    ttlHours: 6,
                    tags: [],
                  },
                ],
              }),
            },
          },
        ],
      }),
    });

    const res = await parseInvoiceSmart(
      '3 л кефира',
      pyaterochka.id,
      { apiKey: 'test-key', baseUrl: 'https://example.test/v1', model: 'gpt-4o-mini' },
      mockFetch as unknown as typeof fetch,
      pyaterochka
    );

    expect(res.engine).toBe('llm');
    expect(res.items[0].category).toBe('dairy');
    expect(res.items[0].tags).toContain('lactose');
    expect(res.items[0].rejectedReason).toMatch(/холодовая цепь/i);
  });

  it('откатывается на локальный парсер при HTTP 500 от LLM API', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const res = await parseInvoiceSmart(
      '4 кг моркови до 24ч',
      'store-1',
      { apiKey: 'test-key', baseUrl: 'https://example.test/v1', model: 'gpt-4o-mini' },
      mockFetch as unknown as typeof fetch
    );

    expect(res.engine).toBe('local');
    expect(res.notice).toMatch(/HTTP 500/i);
    expect(res.items).toHaveLength(1);
  });

  it('откатывается на локальный парсер при пустом списке items в JSON ответа LLM', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"items":[]}' } }] }),
    });
    const res = await parseInvoiceSmart(
      '3 батона до 4ч',
      'store-1',
      { apiKey: 'test-key', baseUrl: 'https://example.test/v1', model: 'gpt-4o-mini' },
      mockFetch as unknown as typeof fetch
    );

    expect(res.engine).toBe('local');
    expect(res.items).toHaveLength(1);
  });

  it('бесшовно откатывается на локальный парсер при сетевой ошибке LLM API', async () => {
    const failingFetch = vi.fn().mockRejectedValue(new Error('network down'));
    const res = await parseInvoiceSmart(
      '5 батонов до 4ч',
      'store-1',
      { apiKey: 'test-key', baseUrl: 'https://example.test/v1', model: 'gpt-4o-mini' },
      failingFetch as unknown as typeof fetch
    );

    expect(res.engine).toBe('local');
    expect(res.notice).toMatch(/fallback/i);
    expect(res.items).toHaveLength(1);
  });
});
