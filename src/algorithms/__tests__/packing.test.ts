import { describe, expect, it } from 'vitest';
import {
  allocateBaskets,
  getDispositionAdvice,
  hasHouseholdConflict,
  validateFoodSafety,
} from '../packing';
import {
  DEFAULT_DISPATCH_WEIGHTS,
  INITIAL_BATCH_ITEMS,
  INITIAL_FAMILIES,
  INITIAL_STORES,
} from '../../data/mockData';
import { FamilyProfile, FoodBatchItem } from '../../types';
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

  it('отклоняет просрочку с TTL = 0', () => {
    expect(validateFoodSafety({ ...baseItem, ttlHours: 0 })).toMatch(/истёкший срок/i);
  });

  it('отклоняет просрочку с отрицательным TTL', () => {
    expect(validateFoodSafety({ ...baseItem, ttlHours: -2.5 })).toMatch(/истёкший срок/i);
  });

  it('отклоняет сырое мясо, курицу, фарш, говядину и свинину', () => {
    expect(validateFoodSafety({ ...baseItem, name: 'Сырое филе курицы' })).toMatch(/сырое мясо/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Фарш домашний охлаждённый' })).toMatch(/сырое мясо/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Говядина вырезка' })).toMatch(/сырое мясо/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Свинина лопатка' })).toMatch(/сырое мясо/i);
  });

  it('отклоняет рыбу и морепродукты (креветки)', () => {
    expect(validateFoodSafety({ ...baseItem, name: 'Форель свежая рыба' })).toMatch(/сырое мясо/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Креветки королевские' })).toMatch(/сырое мясо/i);
  });

  it('отклоняет любую алкогольную продукцию', () => {
    expect(validateFoodSafety({ ...baseItem, name: 'Вино красное сухое' })).toMatch(/алкогол/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Пиво светлое' })).toMatch(/алкогол/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Шампанское брют' })).toMatch(/алкогол/i);
  });

  it('отклоняет детское питание (смеси, пюре, каши) по правилам фудшеринга X5', () => {
    expect(validateFoodSafety({ ...baseItem, name: 'Детское питание яблоко-груша' })).toMatch(
      /детское питание/i
    );
    expect(validateFoodSafety({ ...baseItem, name: 'Молочная смесь 0-6 мес' })).toMatch(
      /детское питание/i
    );
    expect(validateFoodSafety({ ...baseItem, name: 'Детское пюре кабачок' })).toMatch(
      /детское питание/i
    );
  });

  it('отклоняет повреждённую, вздутую, испорченную продукцию и просрочку по названию', () => {
    expect(validateFoodSafety({ ...baseItem, name: 'Йогурт вздутая упаковка' })).toMatch(/упаковк/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Хлеб с плесенью' })).toMatch(/упаковк/i);
    expect(validateFoodSafety({ ...baseItem, name: 'Просроченный кефир' })).toMatch(/истёкший срок/i);
  });

  it('соблюдает регламент холодовой цепи X5: блокирует молочку в рознице без термозоны, но допускает в дарксторе и Перекрёстке', () => {
    const dairyItem: FoodBatchItem = {
      ...baseItem,
      name: 'Молоко 2.5%',
      category: 'dairy',
      tags: ['lactose'],
    };
    const pyaterochka = INITIAL_STORES.find((s) => s.chain === 'Пятёрочка')!;
    const chizhik = INITIAL_STORES.find((s) => s.chain === 'Чижик')!;
    const perekrestok = INITIAL_STORES.find((s) => s.chain === 'Перекрёсток')!;
    const darkstore = INITIAL_STORES.find((s) => s.chain === 'Даркстор X5')!;

    expect(validateFoodSafety(dairyItem, pyaterochka)).toMatch(/холодовая цепь/i);
    expect(validateFoodSafety(dairyItem, chizhik)).toMatch(/холодовая цепь/i);
    expect(validateFoodSafety(dairyItem, perekrestok)).toBeUndefined();
    expect(validateFoodSafety(dairyItem, darkstore)).toBeUndefined();
  });

  it('сохраняет заранее проставленную причину отклонения', () => {
    const preRejected: FoodBatchItem = { ...baseItem, rejectedReason: 'Ручной брак' };
    expect(validateFoodSafety(preRejected, INITIAL_STORES[0])).toBe('Ручной брак');
  });

  it('допускает безопасные продукты с положительным TTL', () => {
    expect(validateFoodSafety(baseItem, INITIAL_STORES[0])).toBeUndefined();
  });
});

describe('getDispositionAdvice (Развилка: уценка -30% vs фудшеринг vs блокировка)', () => {
  const pyaterochka = INITIAL_STORES.find((s) => s.chain === 'Пятёрочка')!;
  const darkstore = INITIAL_STORES.find((s) => s.chain === 'Даркстор X5')!;

  const makeItem = (overrides: Partial<FoodBatchItem>): FoodBatchItem => ({
    id: 'adv-1',
    storeId: pyaterochka.id,
    name: 'Батон нарезной',
    category: 'bread',
    quantity: 4,
    unit: 'шт',
    weightKgPerUnit: 0.4,
    ttlHours: 6,
    tags: ['gluten'],
    ...overrides,
  });

  it('возвращает reject для запрещённых товаров (просрочка, детское питание, холод. цепь)', () => {
    const res = getDispositionAdvice(makeItem({ name: 'Детское питание пюре' }), pyaterochka);
    expect(res.action).toBe('reject');
    expect(res.hint).toMatch(/детское питание/i);
  });

  it('отправляет в приоритетный фудшеринг позиции с косметическим дефектом коробки в дарксторе', () => {
    const res = getDispositionAdvice(
      makeItem({
        storeId: darkstore.id,
        name: 'Гречка ядрица (помята коробка · герметично)',
        category: 'grocery',
        ttlHours: 48,
        tags: [],
      }),
      darkstore
    );
    expect(res.action).toBe('foodsharing');
    expect(res.label).toMatch(/дефект вида/i);
  });

  it('отправляет в фудшеринг сейчас позиции со сроком < 24 ч', () => {
    const res = getDispositionAdvice(makeItem({ ttlHours: 10 }), pyaterochka);
    expect(res.action).toBe('foodsharing');
    expect(res.label).toMatch(/фудшеринг сейчас/i);
  });

  it('подсказывает «Уценка −30% или фонд» для позиций с запасом >= 24 ч', () => {
    const res = getDispositionAdvice(
      makeItem({ name: 'Яблоки сезонные', category: 'produce', ttlHours: 36, tags: [] }),
      pyaterochka
    );
    expect(res.action).toBe('markdown_or_foodsharing');
    expect(res.label).toMatch(/уценка/i);
  });
});

describe('hasHouseholdConflict (Бытовые условия получателей)', () => {
  const baseFamily: FamilyProfile = {
    ...INITIAL_FAMILIES[0],
    householdConstraints: [],
  };

  const makeItem = (overrides: Partial<FoodBatchItem>): FoodBatchItem => ({
    id: 'hc-item',
    storeId: 'store-1',
    name: 'Яблоки сезонные',
    category: 'produce',
    quantity: 2,
    unit: 'кг',
    weightKgPerUnit: 1,
    ttlHours: 12,
    tags: [],
    ...overrides,
  });

  it('не находит конфликтов, если бытовых ограничений нет', () => {
    expect(hasHouseholdConflict(makeItem({ category: 'dairy', ttlHours: 2 }), baseFamily)).toBe(false);
    expect(
      hasHouseholdConflict(makeItem({ name: 'Картофель мытый' }), {
        ...baseFamily,
        householdConstraints: undefined,
      })
    ).toBe(false);
  });

  it('при no_fridge исключает молочную продукцию и скоропорт с TTL < 5 ч', () => {
    const noFridge = { ...baseFamily, householdConstraints: ['no_fridge' as const] };
    expect(hasHouseholdConflict(makeItem({ category: 'dairy', ttlHours: 24 }), noFridge)).toBe(true);
    expect(hasHouseholdConflict(makeItem({ category: 'bread', ttlHours: 3.5 }), noFridge)).toBe(true);
    expect(hasHouseholdConflict(makeItem({ category: 'produce', ttlHours: 6 }), noFridge)).toBe(false);
  });

  it('при no_stove исключает сырой картофель, рис, гречку и макароны, но допускает фрукты и хлеб', () => {
    const noStove = { ...baseFamily, householdConstraints: ['no_stove' as const] };
    expect(hasHouseholdConflict(makeItem({ name: 'Картофель мытый' }), noStove)).toBe(true);
    expect(hasHouseholdConflict(makeItem({ name: 'Рис круглозёрный' }), noStove)).toBe(true);
    expect(hasHouseholdConflict(makeItem({ name: 'Гречка ядрица' }), noStove)).toBe(true);
    expect(hasHouseholdConflict(makeItem({ name: 'Макароны перья' }), noStove)).toBe(true);
    expect(hasHouseholdConflict(makeItem({ name: 'Яблоки сезонные' }), noStove)).toBe(false);
    expect(hasHouseholdConflict(makeItem({ name: 'Батон нарезной', category: 'bread' }), noStove)).toBe(false);
  });
});

describe('allocateBaskets (Constrained Multi-Objective Packing + Вороной)', () => {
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
        storeId: 'store-1',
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
      expect(basket.clearRecipe.stepsList).toHaveLength(3);
      expect(basket.aiExplanation.length).toBeGreaterThan(10);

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
        householdConstraints: [],
      },
      {
        ...INITIAL_FAMILIES[1],
        id: 'far-waiting',
        coords: { lat: 55.774, lon: 37.638 },
        daysSinceLastHelp: 14,
        membersCount: 2,
        restrictions: [],
        householdConstraints: [],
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

  it('не отдаёт скоропорт (< 4 ч) семьям дальше 3.8 км от магазина', () => {
    const store = INITIAL_STORES[0];
    const farFamily: FamilyProfile = {
      ...INITIAL_FAMILIES[0],
      id: 'very-far',
      coords: { lat: 55.85, lon: 37.75 },
      restrictions: [],
      householdConstraints: [],
    };
    const urgentBread: FoodBatchItem = {
      id: 'urg-1',
      storeId: store.id,
      name: 'Батон свежий',
      category: 'bread',
      quantity: 5,
      unit: 'шт',
      weightKgPerUnit: 0.4,
      ttlHours: 2.5,
      tags: ['gluten'],
    };

    const { baskets, unallocatedItems } = allocateBaskets([urgentBread], [store], [farFamily]);
    expect(baskets).toHaveLength(0);
    expect(unallocatedItems).toHaveLength(1);
    expect(unallocatedItems[0].quantity).toBe(5);
  });

  it('ограничивает долю одной категории в корзине (не более 55% после 1.5 кг)', () => {
    const store = INITIAL_STORES[0];
    const fam: FamilyProfile = {
      ...INITIAL_FAMILIES[0],
      id: 'one-fam',
      coords: store.coords,
      membersCount: 4,
      restrictions: [],
      householdConstraints: [],
    };
    const breadFlood: FoodBatchItem[] = [
      {
        id: 'bf-1',
        storeId: store.id,
        name: 'Батон нарезной',
        category: 'bread',
        quantity: 30,
        unit: 'шт',
        weightKgPerUnit: 0.5,
        ttlHours: 6,
        tags: [],
      },
    ];

    const { baskets, unallocatedItems } = allocateBaskets(breadFlood, [store], [fam]);
    expect(baskets).toHaveLength(1);
    // Остановится, как только вес > 1.5 кг (2 кг = 4 батона), не завалив семью 30 батонами
    expect(baskets[0].totalWeightKg).toBeLessThanOrEqual(2.5);
    expect(unallocatedItems[0].quantity).toBeGreaterThan(20);
  });

  it('игнорирует позиции с нулевым количеством и корректно обрабатывает пустую партию', () => {
    const zeroItem: FoodBatchItem = {
      id: 'zero-1',
      storeId: 'store-1',
      name: 'Яблоки',
      category: 'produce',
      quantity: 0,
      unit: 'кг',
      weightKgPerUnit: 1,
      ttlHours: 12,
      tags: [],
    };

    const resZero = allocateBaskets([zeroItem], INITIAL_STORES, INITIAL_FAMILIES);
    expect(resZero.baskets).toHaveLength(0);
    expect(resZero.unallocatedItems).toHaveLength(0);
    expect(resZero.rejectedItems).toHaveLength(0);

    const resEmpty = allocateBaskets([], INITIAL_STORES, INITIAL_FAMILIES);
    expect(resEmpty.baskets).toHaveLength(0);
  });

  it('привязывает каждую семью строго к одному магазину (не дробит корзину между сетями)', () => {
    const { baskets } = allocateBaskets(INITIAL_BATCH_ITEMS, INITIAL_STORES, INITIAL_FAMILIES);
    const seenFamilies = new Set<string>();
    for (const b of baskets) {
      expect(seenFamilies.has(b.family.id)).toBe(false);
      seenFamilies.add(b.family.id);
      for (const a of b.items) {
        expect(a.item.storeId).toBe(b.store.id);
      }
    }
  });

  it('рассчитывает diversityScore от 25 до 100 и daysCovered >= 1', () => {
    const { baskets } = allocateBaskets(INITIAL_BATCH_ITEMS, INITIAL_STORES, INITIAL_FAMILIES);
    for (const b of baskets) {
      expect(b.diversityScore).toBeGreaterThanOrEqual(25);
      expect(b.diversityScore).toBeLessThanOrEqual(100);
      expect(b.daysCovered).toBeGreaterThanOrEqual(1);
    }
  });

  it('использует резервный проход overflow, если в ближайшем магазине товар несовместим по диете', () => {
    const nearStore = INITIAL_STORES[0];
    const backupStore = INITIAL_STORES[1];
    const fam: FamilyProfile = {
      ...INITIAL_FAMILIES[0],
      id: 'gluten-free-near-s1',
      coords: nearStore.coords,
      restrictions: ['gluten'],
      householdConstraints: [],
    };
    const items: FoodBatchItem[] = [
      {
        id: 's1-bread',
        storeId: nearStore.id,
        name: 'Батон нарезной',
        category: 'bread',
        quantity: 5,
        unit: 'шт',
        weightKgPerUnit: 0.4,
        ttlHours: 6,
        tags: ['gluten'],
      },
      {
        id: 's2-apples',
        storeId: backupStore.id,
        name: 'Яблоки сезонные',
        category: 'produce',
        quantity: 4,
        unit: 'кг',
        weightKgPerUnit: 1,
        ttlHours: 24,
        tags: [],
      },
    ];

    const { baskets } = allocateBaskets(items, [nearStore, backupStore], [fam]);
    expect(baskets).toHaveLength(1);
    expect(baskets[0].store.id).toBe(backupStore.id);
  });
});
