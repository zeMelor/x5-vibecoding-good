import { describe, expect, it } from 'vitest';
import { allocateBaskets, hasHouseholdConflict, validateFoodSafety } from '../packing';
import {
  DEFAULT_DISPATCH_WEIGHTS,
  INITIAL_BATCH_ITEMS,
  INITIAL_FAMILIES,
  INITIAL_STORES,
} from '../../data/mockData';
import { FoodBatchItem } from '../../types';
import { distanceKm } from '../geo';

describe('validateFoodSafety (Регламент X5 + холодовая цепь)', () => {
  const baseItem: FoodBatchItem = {
    id: 't-1',
    storeId: 'store-1',
    name: 'Хлеб ржаной',
    category: 'bread',
    quantity: 4,
    unit: 'шт',
    weightKgPerUnit: 0.4,
    ttlHours: 6,
    tags: ['gluten'],
  };

  it('отклоняет просрочку с TTL <= 0', () => {
    expect(validateFoodSafety({ ...baseItem, ttlHours: 0 })).toMatch(/истёкший срок/i);
    expect(validateFoodSafety({ ...baseItem, ttlHours: -2 })).toMatch(/истёкший срок/i);
  });

  it('отклоняет сырое мясо, рыбу, алкоголь и повреждённую упаковку', () => {
    expect(validateFoodSafety({ ...baseItem, name: 'Сырое филе курицы' })).toMatch(/сырое мясо/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Форель свежая рыба' })).toMatch(/сырое мясо/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Вино красное сухое' })).toMatch(/алкогол/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Йогурт вздутая упаковка' })).toMatch(/упаковк/i);
  });

  it('соблюдает регламент холодовой цепи X5: блокирует молочку в рознице без термозоны, но допускает в дарксторе', () => {
    const dairyItem: FoodBatchItem = {
      ...baseItem,
      name: 'Молоко 2.5%',
      category: 'dairy',
      tags: ['lactose'],
    };
    const pyaterochkaNoCold = INITIAL_STORES.find((s) => !s.hasColdChain)!;
    const darkstoreWithCold = INITIAL_STORES.find((s) => s.hasColdChain)!;

    expect(validateFoodSafety(dairyItem, pyaterochkaNoCold)).toMatch(/холодовая цепь/i);
    expect(validateFoodSafety(dairyItem, darkstoreWithCold)).toBeUndefined();
  });

  it('допускает безопасные продукты с положительным TTL', () => {
    expect(validateFoodSafety(baseItem, INITIAL_STORES[0])).toBeUndefined();
  });
});

describe('allocateBaskets (Constrained Multi-Objective Packing + Ясные рецепты)', () => {
  it('соблюдает 100% жёстких ограничений и генерирует «Ясный рецепт» для каждой корзины', () => {
    const itemsWithForbidden: FoodBatchItem[] = [
      ...INITIAL_BATCH_ITEMS,
      {
        id: 'bad-1',
        storeId: 'store-1',
        name: 'Сырая курица охлаждённая',
        category: 'grocery',
        quantity: 5,
        unit: 'кг',
        weightKgPerUnit: 1,
        ttlHours: 5,
        tags: [],
      },
      {
        id: 'bad-2',
        storeId: 'store-2',
        name: 'Просроченный творог',
        category: 'dairy',
        quantity: 3,
        unit: 'шт',
        weightKgPerUnit: 0.2,
        ttlHours: 0,
        tags: ['lactose'],
      },
      {
        id: 'bad-3',
        storeId: 'store-1', // Пятёрочка без холодовой цепи
        name: 'Молоко пастеризованное 1л',
        category: 'dairy',
        quantity: 3,
        unit: 'л',
        weightKgPerUnit: 1.0,
        ttlHours: 4,
        tags: ['lactose'],
      },
    ];

    const { baskets, rejectedItems } = allocateBaskets(
      itemsWithForbidden,
      INITIAL_STORES,
      INITIAL_FAMILIES,
      DEFAULT_DISPATCH_WEIGHTS
    );

    expect(rejectedItems).toHaveLength(3);
    expect(baskets.length).toBeGreaterThan(0);

    for (const basket of baskets) {
      expect(basket.clearRecipe.title.length).toBeGreaterThan(3);
      expect(basket.clearRecipe.steps.length).toBeGreaterThan(10);

      for (const alloc of basket.items) {
        expect(validateFoodSafety(alloc.item, basket.store)).toBeUndefined();
        expect(hasHouseholdConflict(alloc.item, basket.family)).toBe(false);
        for (const tag of alloc.item.tags) {
          expect(basket.family.restrictions).not.toContain(tag);
        }
        if (alloc.item.ttlHours < 4) {
          expect(distanceKm(basket.store.coords, basket.family.coords)).toBeLessThanOrEqual(3.8);
        }
      }

      const targetWeight = Math.max(2.5, basket.family.membersCount * 2.4);
      expect(basket.totalWeightKg).toBeLessThanOrEqual(
        Number((targetWeight * 1.15 + 0.01).toFixed(2))
      );
    }
  });

  it('реагирует на изменение весов приоритета (справедливость vs близость)', () => {
    const singleStore = [INITIAL_STORES[0]];
    const twoFamilies = [
      {
        ...INITIAL_FAMILIES[0],
        id: 'near-recent',
        coords: { lat: 55.7615, lon: 37.619 },
        daysSinceLastHelp: 1,
        membersCount: 2,
        restrictions: [],
      },
      {
        ...INITIAL_FAMILIES[1],
        id: 'far-waiting',
        coords: { lat: 55.774, lon: 37.638 },
        daysSinceLastHelp: 14,
        membersCount: 2,
        restrictions: [],
      },
    ];
    const limitedItems: FoodBatchItem[] = [
      {
        id: 'limited-1',
        storeId: 'store-1',
        name: 'Гречка ядрица',
        category: 'grocery',
        quantity: 2,
        unit: 'пач',
        weightKgPerUnit: 0.8,
        ttlHours: 48,
        tags: [],
      },
    ];

    const fairnessFirst = allocateBaskets(limitedItems, singleStore, twoFamilies, {
      urgency: 1.0,
      fairness: 5.0,
      diversity: 1.0,
      distance: 0.05,
    });
    const distanceFirst = allocateBaskets(limitedItems, singleStore, twoFamilies, {
      urgency: 1.0,
      fairness: 0.1,
      diversity: 1.0,
      distance: 2.5,
    });

    expect(fairnessFirst.baskets.find((b) => b.family.id === 'far-waiting')).toBeDefined();
    expect(distanceFirst.baskets.find((b) => b.family.id === 'near-recent')).toBeDefined();
  });

  it('учитывает бытовые условия получателей (без холодильника / без плиты)', () => {
    const noFridgeFamily = INITIAL_FAMILIES.find((f) =>
      f.householdConstraints?.includes('no_fridge')
    )!;
    const noStoveFamily = INITIAL_FAMILIES.find((f) =>
      f.householdConstraints?.includes('no_stove')
    )!;

    const dairyItem: FoodBatchItem = {
      id: 'hc-dairy',
      storeId: 'store-3',
      name: 'Йогурт натуральный',
      category: 'dairy',
      quantity: 3,
      unit: 'шт',
      weightKgPerUnit: 0.35,
      ttlHours: 8,
      tags: ['lactose'],
    };
    const rawGrainItem: FoodBatchItem = {
      id: 'hc-rice',
      storeId: 'store-4',
      name: 'Рис круглозёрный',
      category: 'grocery',
      quantity: 3,
      unit: 'пач',
      weightKgPerUnit: 0.8,
      ttlHours: 48,
      tags: [],
    };

    expect(hasHouseholdConflict(dairyItem, noFridgeFamily)).toBe(true);
    expect(hasHouseholdConflict(rawGrainItem, noStoveFamily)).toBe(true);
  });
});
