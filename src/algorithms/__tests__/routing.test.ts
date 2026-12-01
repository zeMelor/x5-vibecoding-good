import { describe, expect, it } from 'vitest';
import { optimizeOrder2Opt, runFoodsharingDispatch, totalPathDistance } from '../routing';
import {
  INITIAL_BATCH_ITEMS,
  INITIAL_FAMILIES,
  INITIAL_STORES,
  INITIAL_VOLUNTEERS,
  RUSH_HOUR_EXTRA_ITEMS,
} from '../../data/mockData';
import { FamilyBasket, FoodBatchItem, Volunteer } from '../../types';
import { distanceKm } from '../geo';

function makeMockBasket(
  id: string,
  coords: { lat: number; lon: number },
  store = INITIAL_STORES[0]
): FamilyBasket {
  return {
    id,
    family: { ...INITIAL_FAMILIES[0], id: `fam-${id}`, coords },
    store,
    items: [],
    totalWeightKg: 4,
    daysCovered: 2,
    minTtlHours: 6,
    diversityScore: 75,
    aiExplanation: '',
    clearRecipe: {
      title: 'Тест',
      steps: 'Тест',
      stepsList: ['Шаг 1', 'Шаг 2', 'Шаг 3'],
      prepMinutes: 5,
      safeNote: 'Ок',
    },
  };
}

describe('totalPathDistance & optimizeOrder2Opt', () => {
  it('возвращает 0 для пустого списка корзин', () => {
    expect(totalPathDistance(INITIAL_STORES[0].coords, [])).toBe(0);
  });

  it('корректно считает длину пути для 1 и 2 остановок', () => {
    const s = INITIAL_STORES[0].coords;
    const c1 = { lat: 55.77, lon: 37.62 };
    const c2 = { lat: 55.78, lon: 37.63 };
    const b1 = makeMockBasket('1', c1);
    const b2 = makeMockBasket('2', c2);

    expect(totalPathDistance(s, [b1])).toBe(distanceKm(s, c1));
    expect(totalPathDistance(s, [b1, b2])).toBe(
      Number((distanceKm(s, c1) + distanceKm(c1, c2)).toFixed(2))
    );
  });

  it('возвращает копию без изменений для 0 и 1 корзин', () => {
    const s = INITIAL_STORES[0].coords;
    expect(optimizeOrder2Opt(s, [])).toEqual([]);
    const b1 = makeMockBasket('1', { lat: 55.77, lon: 37.62 });
    const opt = optimizeOrder2Opt(s, [b1]);
    expect(opt).toHaveLength(1);
    expect(opt[0].id).toBe('1');
  });

  it('переставляет пару остановок, если обратный порядок короче', () => {
    const s = { lat: 55.75, lon: 37.6 };
    const far = makeMockBasket('far', { lat: 55.79, lon: 37.6 });
    const near = makeMockBasket('near', { lat: 55.76, lon: 37.6 });

    const opt = optimizeOrder2Opt(s, [far, near]);
    expect(opt.map((b) => b.id)).toEqual(['near', 'far']);
  });

  it('оставляет пару остановок как есть, если исходный порядок уже оптимален', () => {
    const s = { lat: 55.75, lon: 37.6 };
    const near = makeMockBasket('near', { lat: 55.76, lon: 37.6 });
    const far = makeMockBasket('far', { lat: 55.79, lon: 37.6 });

    const opt = optimizeOrder2Opt(s, [near, far]);
    expect(opt.map((b) => b.id)).toEqual(['near', 'far']);
  });

  it('строго сокращает зигзагообразный маршрут и сохраняет все ID корзин', () => {
    const store = INITIAL_STORES[0];
    const zigzagCoords = [
      { lat: 55.785, lon: 37.62 },
      { lat: 55.735, lon: 37.62 },
      { lat: 55.782, lon: 37.625 },
      { lat: 55.738, lon: 37.625 },
    ];
    const mockBaskets = zigzagCoords.map((coords, idx) => makeMockBasket(`b-${idx}`, coords, store));

    const beforeDist = totalPathDistance(store.coords, mockBaskets);
    const optimized = optimizeOrder2Opt(store.coords, mockBaskets);
    const afterDist = totalPathDistance(store.coords, optimized);

    expect(optimized).toHaveLength(mockBaskets.length);
    expect(new Set(optimized.map((b) => b.id))).toEqual(new Set(mockBaskets.map((b) => b.id)));
    expect(afterDist).toBeLessThan(beforeDist);
  });

  it('гарантирует totalPathDistance(opt) <= totalPathDistance(input) для 5 точек', () => {
    const s = INITIAL_STORES[0].coords;
    const baskets = [
      makeMockBasket('a', { lat: 55.79, lon: 37.65 }),
      makeMockBasket('b', { lat: 55.74, lon: 37.58 }),
      makeMockBasket('c', { lat: 55.77, lon: 37.64 }),
      makeMockBasket('d', { lat: 55.75, lon: 37.61 }),
      makeMockBasket('e', { lat: 55.78, lon: 37.59 }),
    ];

    const before = totalPathDistance(s, baskets);
    const after = totalPathDistance(s, optimizeOrder2Opt(s, baskets));
    expect(after).toBeLessThanOrEqual(before);
  });
});

describe('runFoodsharingDispatch (CVRPTW + холодовая цепь + Цифровые сертификаты)', () => {
  it('соблюдает грузоподъёмность, временные окна (availableMinutes и TTL) и термокороб для молочки', () => {
    const summary = runFoodsharingDispatch(
      [...INITIAL_BATCH_ITEMS, ...RUSH_HOUR_EXTRA_ITEMS],
      INITIAL_STORES,
      INITIAL_FAMILIES,
      INITIAL_VOLUNTEERS
    );

    expect(summary.routes.length).toBeGreaterThan(0);

    for (const route of summary.routes) {
      expect(route.totalWeightKg).toBeLessThanOrEqual(route.volunteer.maxCapacityKg);
      expect(route.totalDurationMinutes).toBeLessThanOrEqual(route.volunteer.availableMinutes);
      for (const stop of route.stops) {
        if (stop.basket) {
          expect(stop.etaMinutes).toBeLessThanOrEqual(stop.basket.minTtlHours * 60);
        }
      }
      if (route.requiresColdChain) {
        expect(route.volunteer.hasThermoBox).toBe(true);
      }
      expect(route.totalDistanceKm).toBeLessThanOrEqual(route.naiveDistanceKm);
      expect(route.totalDurationMinutes).toBeLessThanOrEqual(route.naiveDurationMinutes);
      expect(route.naiveStops.length).toBe(route.stops.length);
    }

    expect(summary.optimizedTotalDistanceKm).toBeLessThanOrEqual(summary.naiveTotalDistanceKm);
  });

  it('разбивает крупную партию одного магазина между несколькими волонтёрами', () => {
    const store = INITIAL_STORES[0];
    const heavyBatch: FoodBatchItem[] = [
      {
        id: 'h-1',
        storeId: store.id,
        name: 'Яблоки сезонные',
        category: 'produce',
        quantity: 20,
        unit: 'кг',
        weightKgPerUnit: 1.0,
        ttlHours: 12,
        tags: [],
      },
      {
        id: 'h-2',
        storeId: store.id,
        name: 'Гречка ядрица',
        category: 'grocery',
        quantity: 20,
        unit: 'пач',
        weightKgPerUnit: 0.8,
        ttlHours: 48,
        tags: [],
      },
      {
        id: 'h-3',
        storeId: store.id,
        name: 'Батон нарезной',
        category: 'bread',
        quantity: 15,
        unit: 'шт',
        weightKgPerUnit: 0.4,
        ttlHours: 6,
        tags: ['gluten'],
      },
    ];

    const smallVolunteers = [
      { ...INITIAL_VOLUNTEERS[1], id: 'v-a', maxCapacityKg: 16 },
      { ...INITIAL_VOLUNTEERS[3], id: 'v-b', maxCapacityKg: 16 },
      { ...INITIAL_VOLUNTEERS[4], id: 'v-c', maxCapacityKg: 16 },
    ];

    const summary = runFoodsharingDispatch(heavyBatch, [store], INITIAL_FAMILIES, smallVolunteers);

    expect(summary.routes.length).toBeGreaterThanOrEqual(2);
    expect(summary.routes.every((r) => r.splitTotal === summary.routes.length)).toBe(true);
    expect(summary.routes.map((r) => r.splitIndex)).toEqual(
      summary.routes.map((_, i) => i + 1)
    );
    for (const r of summary.routes) {
      expect(r.totalWeightKg).toBeLessThanOrEqual(16);
    }
  });

  it('автоматически предлагает Цифровой сертификат «Выручаем» семьям с жёсткой диетой без подходящей корзины', () => {
    const store = INITIAL_STORES[0];
    const glutenOnlyBatch: FoodBatchItem[] = [
      {
        id: 'g-1',
        storeId: store.id,
        name: 'Батон нарезной',
        category: 'bread',
        quantity: 6,
        unit: 'шт',
        weightKgPerUnit: 0.4,
        ttlHours: 6,
        tags: ['gluten'],
      },
    ];
    const celiacFamily = INITIAL_FAMILIES.find((f) => f.restrictions.includes('gluten'))!;

    const summary = runFoodsharingDispatch(
      glutenOnlyBatch,
      [store],
      [celiacFamily],
      INITIAL_VOLUNTEERS
    );

    expect(summary.routes).toHaveLength(0);
    expect(summary.certificateSuggestions).toHaveLength(1);
    expect(summary.certificateSuggestions[0].family.id).toBe(celiacFamily.id);
    expect(summary.certificateSuggestions[0].validChains).toEqual(['Пятёрочка', 'Перекрёсток']);
    expect(summary.certificateSuggestions[0].recommendedAmountRub).toBeGreaterThanOrEqual(1000);
  });

  it('масштабирует номинал цифрового сертификата по размеру семьи (1000 / 1500 / 2000 ₽)', () => {
    const f1 = { ...INITIAL_FAMILIES[0], id: 's-1', membersCount: 1 };
    const f3 = { ...INITIAL_FAMILIES[0], id: 's-3', membersCount: 3 };
    const f5 = { ...INITIAL_FAMILIES[0], id: 's-5', membersCount: 5 };

    const summary = runFoodsharingDispatch([], INITIAL_STORES, [f1, f3, f5], INITIAL_VOLUNTEERS);
    const byId = new Map(summary.certificateSuggestions.map((c) => [c.family.id, c.recommendedAmountRub]));

    expect(byId.get('s-1')).toBe(1000);
    expect(byId.get('s-3')).toBe(1500);
    expect(byId.get('s-5')).toBe(2000);
  });

  it('выписывает доп. сертификат на 1000 ₽, если семья с диетой получила < 45% суточной нормы', () => {
    const store = INITIAL_STORES[0];
    const bigDietFamily = {
      ...INITIAL_FAMILIES[0],
      id: 'big-diet',
      coords: store.coords,
      membersCount: 5, // target = 12 кг; 45% = 5.4 кг
      restrictions: ['gluten' as const],
      restrictionNotes: 'Без глютена',
      householdConstraints: [],
    };
    const tinyBatch: FoodBatchItem[] = [
      {
        id: 'tiny-1',
        storeId: store.id,
        name: 'Яблоки сезонные',
        category: 'produce',
        quantity: 2,
        unit: 'кг',
        weightKgPerUnit: 1,
        ttlHours: 12,
        tags: [],
      },
    ];

    const summary = runFoodsharingDispatch(tinyBatch, [store], [bigDietFamily], INITIAL_VOLUNTEERS);
    expect(summary.routes).toHaveLength(1);
    expect(summary.certificateSuggestions).toHaveLength(1);
    expect(summary.certificateSuggestions[0].recommendedAmountRub).toBe(1000);
    expect(summary.certificateSuggestions[0].reason).toMatch(/нормы/i);
  });

  it('не назначает молочный маршрут волонтёру без термокороба', () => {
    const darkstore = INITIAL_STORES.find((s) => s.hasColdChain)!;
    const dairyBatch: FoodBatchItem[] = [
      {
        id: 'd-only',
        storeId: darkstore.id,
        name: 'Йогурт натуральный',
        category: 'dairy',
        quantity: 4,
        unit: 'шт',
        weightKgPerUnit: 0.5,
        ttlHours: 8,
        tags: ['lactose'],
      },
    ];
    const noThermoVolunteer: Volunteer = {
      ...INITIAL_VOLUNTEERS[0],
      id: 'v-no-thermo',
      hasThermoBox: false,
      coords: darkstore.coords,
    };
    const safeFamily = {
      ...INITIAL_FAMILIES[0],
      coords: darkstore.coords,
      restrictions: [],
      householdConstraints: [],
    };

    const summary = runFoodsharingDispatch(dairyBatch, [darkstore], [safeFamily], [noThermoVolunteer]);
    expect(summary.routes).toHaveLength(0);
    expect(summary.unassignedBasketsCount).toBe(1);
  });

  it('отклоняет волонтёра с недостаточным временным окном availableMinutes', () => {
    const store = INITIAL_STORES[0];
    const tightVolunteer: Volunteer = {
      ...INITIAL_VOLUNTEERS[0],
      id: 'v-busy',
      availableMinutes: 3, // невозможно доехать и выдать даже 1 точку
    };
    const item: FoodBatchItem = {
      id: 't-item',
      storeId: store.id,
      name: 'Яблоки',
      category: 'produce',
      quantity: 3,
      unit: 'кг',
      weightKgPerUnit: 1,
      ttlHours: 12,
      tags: [],
    };
    const fam = { ...INITIAL_FAMILIES[0], coords: store.coords, restrictions: [], householdConstraints: [] };

    const summary = runFoodsharingDispatch([item], [store], [fam], [tightVolunteer]);
    expect(summary.routes).toHaveLength(0);
    expect(summary.unassignedBasketsCount).toBe(1);
  });

  it('равномерно охватывает все 4 магазина X5 по территориальному зонированию', () => {
    const summary = runFoodsharingDispatch(
      INITIAL_BATCH_ITEMS,
      INITIAL_STORES,
      INITIAL_FAMILIES,
      INITIAL_VOLUNTEERS
    );

    const activeStoreIds = new Set(summary.routes.map((r) => r.store.id));
    expect(activeStoreIds.size).toBe(4);
    expect(summary.routes.length).toBeGreaterThanOrEqual(4);
  });

  it('соблюдает баланс масс (totalRescuedKg + unallocatedKg = totalAvailableKg) и сумму по категориям', () => {
    const summary = runFoodsharingDispatch(
      INITIAL_BATCH_ITEMS,
      INITIAL_STORES,
      INITIAL_FAMILIES,
      INITIAL_VOLUNTEERS
    );

    expect(
      Number((summary.totalRescuedKg + summary.unallocatedKg).toFixed(1))
    ).toBeCloseTo(summary.totalAvailableKg, 1);

    const catSum = Object.values(summary.categoryBreakdown).reduce((a, b) => a + b, 0);
    expect(catSum).toBeCloseTo(summary.totalRescuedKg, 0);
    expect(summary.totalPersonDays).toBeGreaterThan(0);
    expect(summary.estimatedDisposalSavingsRub).toBeGreaterThan(0);
  });

  it('возвращает нулевую сводку при пустой партии продуктов', () => {
    const summary = runFoodsharingDispatch([], INITIAL_STORES, INITIAL_FAMILIES, INITIAL_VOLUNTEERS);
    expect(summary.routes).toHaveLength(0);
    expect(summary.totalAvailableKg).toBe(0);
    expect(summary.totalRescuedKg).toBe(0);
    expect(summary.rescueRatePercent).toBe(0);
    expect(summary.familiesHelped).toBe(0);
    expect(summary.avgRouteTimeReductionPercent).toBe(0);
  });
});
