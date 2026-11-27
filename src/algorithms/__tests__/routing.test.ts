import { describe, expect, it } from 'vitest';
import { optimizeOrder2Opt, runFoodsharingDispatch, totalPathDistance } from '../routing';
import {
  INITIAL_BATCH_ITEMS,
  INITIAL_FAMILIES,
  INITIAL_STORES,
  INITIAL_VOLUNTEERS,
  RUSH_HOUR_EXTRA_ITEMS,
} from '../../data/mockData';
import { FamilyBasket, FoodBatchItem } from '../../types';

describe('optimizeOrder2Opt', () => {
  it('строго сокращает зигзагообразный маршрут и никогда не ухудшает расстояние', () => {
    const store = INITIAL_STORES[0];
    const zigzagCoords = [
      { lat: 55.785, lon: 37.62 },
      { lat: 55.735, lon: 37.62 },
      { lat: 55.782, lon: 37.625 },
      { lat: 55.738, lon: 37.625 },
    ];

    const mockBaskets: FamilyBasket[] = zigzagCoords.map((coords, idx) => ({
      id: `b-${idx}`,
      family: { ...INITIAL_FAMILIES[idx], coords },
      store,
      items: [],
      totalWeightKg: 4,
      daysCovered: 2,
      minTtlHours: 6,
      diversityScore: 75,
      aiExplanation: '',
      clearRecipe: { title: 'Тест', steps: 'Тест', stepsList: ['Тест'], prepMinutes: 5, safeNote: 'Ок' },
    }));

    const beforeDist = totalPathDistance(store.coords, mockBaskets);
    const optimized = optimizeOrder2Opt(store.coords, mockBaskets);
    const afterDist = totalPathDistance(store.coords, optimized);

    expect(optimized).toHaveLength(mockBaskets.length);
    expect(afterDist).toBeLessThan(beforeDist);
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
      // 1. Строгий инвариант грузоподъёмности CVRP
      expect(route.totalWeightKg).toBeLessThanOrEqual(route.volunteer.maxCapacityKg);

      // 2. Строгий инвариант временного окна CVRPTW
      expect(route.totalDurationMinutes).toBeLessThanOrEqual(route.volunteer.availableMinutes);
      for (const stop of route.stops) {
        if (stop.basket) {
          expect(stop.etaMinutes).toBeLessThanOrEqual(stop.basket.minTtlHours * 60);
        }
      }

      // 3. Холодовая цепь: молочку везут только волонтёры с термокоробом
      if (route.requiresColdChain) {
        expect(route.volunteer.hasThermoBox).toBe(true);
      }

      // 4. Честный бенчмарк: 2-opt не длиннее наивного порядка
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
    expect(summary.certificateSuggestions[0].recommendedAmountRub).toBeGreaterThanOrEqual(1000);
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
});
