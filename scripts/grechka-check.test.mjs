import { describe, expect, it } from 'vitest';
import { formatCheckReceipt, parseTranscriptUsage } from './grechka-check.mjs';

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

    const receipt = formatCheckReceipt(stats);
    expect(receipt).toContain('3 пачки гречки');
    expect(receipt).toContain('140');
  });
});
