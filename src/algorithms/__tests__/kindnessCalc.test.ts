import { describe, expect, it } from 'vitest';
import { buildKindnessBasket } from '../kindnessCalc';

describe('buildKindnessBasket (Калькулятор «Корзины доброты»)', () => {
  it('никогда не превышает заданный бюджет и собирает сбалансированный набор', () => {
    const res = buildKindnessBasket(2000, 3, []);
    expect(res.totalRub).toBeLessThanOrEqual(2000);
    expect(res.totalRub).toBeGreaterThan(1500);
    expect(res.remainingBudgetRub).toBe(2000 - res.totalRub);
    expect(res.lines.length).toBeGreaterThanOrEqual(4);
    expect(res.personDays).toBeGreaterThan(0);
    expect(res.totalProteinG).toBeGreaterThan(0);
    expect(res.proteinPerPersonDayG).toBeGreaterThan(res.baselineGrainOnlyProteinG);
  });

  it('строго исключает запрещённые аллергены и диетические ограничения', () => {
    const res = buildKindnessBasket(3500, 4, ['gluten', 'lactose', 'sugar', 'nuts']);
    expect(res.totalRub).toBeLessThanOrEqual(3500);
    expect(res.lines.length).toBeGreaterThan(0);

    for (const line of res.lines) {
      expect(line.product.tags).not.toContain('gluten');
      expect(line.product.tags).not.toContain('lactose');
      expect(line.product.tags).not.toContain('sugar');
      expect(line.product.tags).not.toContain('nuts');
    }
  });
});
