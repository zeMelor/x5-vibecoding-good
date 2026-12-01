import { describe, expect, it } from 'vitest';
import {
  formatCheckReceipt,
  parseTranscriptUsage,
  PRODUCTS,
  renderWidgetSvg,
} from './grechka-check.mjs';

describe('grechka-check (порт формулы grechka-coding/x5-club-widget)', () => {
  it('складывает input + output + cache_write и строго исключает cache_read', () => {
    const sampleJsonl = [
      JSON.stringify({
        created_at: '2026-11-26T14:00:00Z',
        input_tokens: 1200,
        output_tokens: 300,
        cache_read_tokens: 50000,
      }),
      JSON.stringify({
        created_at: '2026-11-27T15:00:00Z',
        input_tokens: 800,
        output_tokens: 450,
        cache_creation_input_tokens: 250,
        cache_read_tokens: 90000,
      }),
    ].join('\n');

    const stats = parseTranscriptUsage(sampleJsonl);

    expect(stats.eatenTokens).toBe(3000);
    expect(stats.grechkaPacks).toBe(3);
    expect(stats.cacheReadTokensExcluded).toBe(140000);
    expect(stats.days).toHaveLength(2);
  });

  it('поддерживает вложенный формат usage (Claude / Anthropic JSONL)', () => {
    const nestedJsonl = JSON.stringify({
      created_at: '2026-12-01T10:00:00Z',
      usage: {
        input_tokens: 2500,
        output_tokens: 1500,
        cache_creation_input_tokens: 1000,
        cache_read_input_tokens: 75000,
      },
    });

    const stats = parseTranscriptUsage(nestedJsonl);
    expect(stats.eatenTokens).toBe(5000);
    expect(stats.grechkaPacks).toBe(5);
    expect(stats.cacheReadTokensExcluded).toBe(75000);
    expect(stats.turnsCount).toBe(1);
  });

  it('безопасно пропускает битые, пустые и нулевые строки лога', () => {
    const noisy = [
      '',
      'not valid json',
      JSON.stringify({ created_at: '2026-12-01T10:00:00Z', message: 'no tokens' }),
      JSON.stringify({ created_at: '2026-12-01T10:05:00Z', input_tokens: 1000, output_tokens: 0 }),
    ].join('\n');

    const stats = parseTranscriptUsage(noisy);
    expect(stats.turnsCount).toBe(1);
    expect(stats.eatenTokens).toBe(1000);
    expect(stats.grechkaPacks).toBe(1);
  });

  it('formatCheckReceipt выводит пачки гречки, исключённый кэш и все 5 товаров виджета', () => {
    const stats = parseTranscriptUsage(
      JSON.stringify({
        created_at: '2026-11-27T12:00:00Z',
        input_tokens: 2500,
        output_tokens: 500,
        cache_read_tokens: 120000,
      })
    );
    const receipt = formatCheckReceipt(stats);

    expect(Object.keys(PRODUCTS)).toEqual(['grechka', 'pelmeni', 'baton', 'moloko', 'banany']);
    expect(receipt).toContain('3 пачки гречки');
    expect(receipt).toContain('120');
    expect(receipt).toContain('grechka-coding/x5-club-widget');
  });

  it('renderWidgetSvg генерирует валидный SVG-виджет с фирменными цветами X5 и разбивкой по дням', () => {
    const stats = parseTranscriptUsage(
      [
        JSON.stringify({ created_at: '2026-11-26T12:00:00Z', input_tokens: 1500, output_tokens: 500 }),
        JSON.stringify({ created_at: '2026-12-01T12:00:00Z', input_tokens: 2000, output_tokens: 1000 }),
      ].join('\n')
    );
    const svg = renderWidgetSvg(stats);

    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg.trim().endsWith('</svg>')).toBe(true);
    expect(svg).toContain('#042E09');
    expect(svg).toContain('#5FAF2D');
    expect(svg).toContain('2026-11-26');
    expect(svg).toContain('2026-12-01');
    expect(svg).toContain('Выручаем.AI');
  });
});
