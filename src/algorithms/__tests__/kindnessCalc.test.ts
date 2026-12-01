import { describe, expect, it } from 'vitest';
import {
  buildKindnessBasket,
  KINDNESS_CATALOG,
  RECIPIENT_PRESETS,
} from '../kindnessCalc';

describe('buildKindnessBasket (Калькулятор «Корзины доброты»)', () => {
  it('никогда не превышает заданный бюджет и собирает сбалансированный набор из 4 групп', () => {
    const res = buildKindnessBasket(2000, 3, []);
    expect(res.totalRub).toBeLessThanOrEqual(2000);
    expect(res.totalRub).toBeGreaterThan(1500);
    expect(res.remainingBudgetRub).toBe(2000 - res.totalRub);
    expect(res.lines.length).toBeGreaterThanOrEqual(4);
    const groups = new Set(res.lines.map((l) => l.product.group));
    expect(groups.size).toBe(4);
    expect(res.personDays).toBeGreaterThan(0);
    expect(res.totalProteinG).toBeGreaterThan(0);
    expect(res.proteinPerPersonDayG).toBeGreaterThan(res.baselineGrainOnlyProteinG);
  });

  it('строго исключает все 4 аллергена одновременно', () => {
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

  it('строго исключает продукты с сахаром при диабете (sugar)', () => {
    const res = buildKindnessBasket(2500, 2, ['sugar']);
    for (const line of res.lines) {
      expect(line.product.tags).not.toContain('sugar');
    }
  });

  it('строго исключает глютен (gluten) — ни макарон, ни овсянки, ни печенья', () => {
    const res = buildKindnessBasket(2500, 2, ['gluten']);
    for (const line of res.lines) {
      expect(line.product.tags).not.toContain('gluten');
    }
  });

  it('строго исключает лактозу (lactose) — молоко не попадает в корзину', () => {
    const res = buildKindnessBasket(2500, 2, ['lactose']);
    expect(res.lines.some((l) => l.product.id === 'k-milk-uht')).toBe(false);
  });

  it('строго исключает орехи (nuts)', () => {
    const res = buildKindnessBasket(2500, 2, ['nuts']);
    for (const line of res.lines) {
      expect(line.product.tags).not.toContain('nuts');
    }
  });

  it('при режиме noStove исключает все продукты, требующие варки на плите', () => {
    const res = buildKindnessBasket(2000, 2, [], { noStove: true });
    expect(res.noStoveApplied).toBe(true);
    expect(res.lines.length).toBeGreaterThan(0);
    for (const line of res.lines) {
      expect(line.product.requiresCooking).not.toBe(true);
    }
  });

  it('при комбинации noStove + gluten сохраняет группу «Крупы и гарниры» через гречневые хлебцы', () => {
    const res = buildKindnessBasket(2000, 1, ['gluten'], { noStove: true });
    expect(res.lines.some((l) => l.product.id === 'k-crispbread')).toBe(true);
    for (const line of res.lines) {
      expect(line.product.requiresCooking).not.toBe(true);
      expect(line.product.tags).not.toContain('gluten');
    }
  });

  it('корректно собирает наборы для всех 5 шаблонов получателей фонда «Выручаем»', () => {
    expect(RECIPIENT_PRESETS).toHaveLength(5);
    for (const preset of RECIPIENT_PRESETS) {
      const res = buildKindnessBasket(preset.budgetRub, preset.familyMembers, preset.restrictions, {
        noStove: preset.noStove,
      });
      expect(res.totalRub).toBeLessThanOrEqual(preset.budgetRub);
      expect(res.totalRub).toBeGreaterThan(0);
      expect(res.lines.length).toBeGreaterThanOrEqual(4);
      expect(res.noStoveApplied).toBe(preset.noStove);
      for (const line of res.lines) {
        for (const r of preset.restrictions) {
          expect(line.product.tags).not.toContain(r);
        }
        if (preset.noStove) {
          expect(line.product.requiresCooking).not.toBe(true);
        }
      }
    }
  });

  it('возвращает пустую корзину при нулевом или отрицательном бюджете', () => {
    const zero = buildKindnessBasket(0, 2, []);
    expect(zero.lines).toHaveLength(0);
    expect(zero.totalRub).toBe(0);
    expect(zero.remainingBudgetRub).toBe(0);
    expect(zero.personDays).toBe(0);
    expect(zero.x5ClubPointsCost).toBe(0);

    const negative = buildKindnessBasket(-500, 2, []);
    expect(negative.lines).toHaveLength(0);
    expect(negative.totalRub).toBe(0);
  });

  it('возвращает пустую корзину, если бюджет меньше самой дешёвой позиции каталога', () => {
    const minPrice = Math.min(...KINDNESS_CATALOG.map((p) => p.priceRub));
    const res = buildKindnessBasket(minPrice - 1, 1, []);
    expect(res.lines).toHaveLength(0);
    expect(res.totalRub).toBe(0);
    expect(res.remainingBudgetRub).toBe(minPrice - 1);
  });

  it('ограничивает количество масла и чая даже на крупном бюджете (8000 ₽)', () => {
    const res = buildKindnessBasket(8000, 3, []);
    const oilLine = res.lines.find((l) => l.product.id === 'k-oil');
    const teaLine = res.lines.find((l) => l.product.id === 'k-tea');
    expect(oilLine?.quantity ?? 0).toBeLessThanOrEqual(1);
    expect(teaLine?.quantity ?? 0).toBeLessThanOrEqual(1);
    expect(res.totalRub).toBeLessThanOrEqual(8000);
  });

  it('считает стоимость в баллах X5 Клуба строго по курсу 10 баллов = 1 ₽', () => {
    const res = buildKindnessBasket(1500, 2, []);
    expect(res.x5ClubPointsCost).toBe(res.totalRub * 10);
  });

  it('ограничивает proteinNormPercent диапазоном 0..100', () => {
    const res = buildKindnessBasket(5000, 4, []);
    expect(res.proteinNormPercent).toBeGreaterThan(0);
    expect(res.proteinNormPercent).toBeLessThanOrEqual(100);
  });

  it('уменьшает daysForFamily пропорционально росту семьи при том же бюджете', () => {
    const forOne = buildKindnessBasket(2500, 1, []);
    const forFive = buildKindnessBasket(2500, 5, []);
    expect(forOne.daysForFamily).toBeGreaterThan(forFive.daysForFamily);
  });

  it('сохраняет инвариант сумм строк = итогу корзины по рублям, весу и ккал', () => {
    const res = buildKindnessBasket(3000, 3, []);
    const sumRub = res.lines.reduce((acc, l) => acc + l.subtotalRub, 0);
    const sumKcal = res.lines.reduce((acc, l) => acc + l.subtotalKcal, 0);
    const sumKg = Number(res.lines.reduce((acc, l) => acc + l.subtotalKg, 0).toFixed(1));

    expect(sumRub).toBe(res.totalRub);
    expect(sumKcal).toBe(res.totalKcal);
    expect(sumKg).toBe(res.totalWeightKg);
  });
});
