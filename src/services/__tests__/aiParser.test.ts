import { describe, expect, it, vi } from 'vitest';
import { parseInvoiceSmart, parseInvoiceText } from '../aiParser';

describe('parseInvoiceText (локальный AI-парсер)', () => {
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

  it('бесшовно откатывается на локальный парсер при ошибке LLM API', async () => {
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
