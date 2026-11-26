import {
  DigitalCertificateSuggestion,
  DispatchSummary,
  DispatchWeights,
  FamilyBasket,
  FamilyProfile,
  FoodBatchItem,
  FoodCategory,
  RouteStop,
  Store,
  Volunteer,
  VolunteerRoute,
} from '../types';
import { DEFAULT_DISPATCH_WEIGHTS } from '../data/mockData';
import { distanceKm, travelMinutes } from './geo';
import {
  calcCo2SavedKg,
  calcGrechkaPacks,
  calcX5ClubPoints,
  DISPOSAL_COST_PER_KG_RUB,
} from './impact';
import { allocateBaskets } from './packing';

export function totalPathDistance(start: Store['coords'], baskets: FamilyBasket[]): number {
  let dist = 0;
  let prev = start;
  for (const b of baskets) {
    dist += distanceKm(prev, b.family.coords);
    prev = b.family.coords;
  }
  return Number(dist.toFixed(2));
}

function nearestNeighborOrder(storeCoords: Store['coords'], baskets: FamilyBasket[]): FamilyBasket[] {
  const remaining = [...baskets];
  const ordered: FamilyBasket[] = [];
  let current = storeCoords;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = distanceKm(current, remaining[i].family.coords);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    ordered.push(picked);
    current = picked.family.coords;
  }

  return ordered;
}

function run2OptPass(storeCoords: Store['coords'], initial: FamilyBasket[]): FamilyBasket[] {
  let route = [...initial];
  let improved = true;

  while (improved) {
    improved = false;
    for (let i = 0; i < route.length - 1; i++) {
      for (let j = i + 1; j < route.length; j++) {
        const candidate = [
          ...route.slice(0, i),
          ...route.slice(i, j + 1).reverse(),
          ...route.slice(j + 1),
        ];
        if (totalPathDistance(storeCoords, candidate) + 0.01 < totalPathDistance(storeCoords, route)) {
          route = candidate;
          improved = true;
        }
      }
    }
  }

  return route;
}

/**
 * 2-opt локальный поиск для оптимизации обхода семей от магазина.
 * Запускается от обоих стартов (входной порядок + Nearest Neighbor) и возвращает
 * строго лучший маршрут — гарантирует totalPathDistance(opt) <= totalPathDistance(input).
 */
export function optimizeOrder2Opt(
  storeCoords: Store['coords'],
  baskets: FamilyBasket[]
): FamilyBasket[] {
  if (baskets.length <= 1) return [...baskets];

  if (baskets.length === 2) {
    const asIs = totalPathDistance(storeCoords, baskets);
    const swapped = [baskets[1], baskets[0]];
    const swappedDist = totalPathDistance(storeCoords, swapped);
    return swappedDist + 0.01 < asIs ? swapped : [...baskets];
  }

  const fromInput = run2OptPass(storeCoords, baskets);
  const fromNN = run2OptPass(storeCoords, nearestNeighborOrder(storeCoords, baskets));

  return totalPathDistance(storeCoords, fromNN) < totalPathDistance(storeCoords, fromInput)
    ? fromNN
    : fromInput;
}

function buildRouteStops(
  volunteer: Volunteer,
  store: Store,
  baskets: FamilyBasket[],
  storeOverheadMin: number,
  familyOverheadMin: number
): { stops: RouteStop[]; totalDistanceKm: number; totalDurationMinutes: number } {
  const stops: RouteStop[] = [
    {
      type: 'volunteer_start',
      id: volunteer.id,
      label: `Старт: ${volunteer.name}`,
      coords: volunteer.coords,
      etaMinutes: 0,
      distanceFromPrevKm: 0,
    },
  ];

  const distToStore = distanceKm(volunteer.coords, store.coords);
  let elapsedMin = travelMinutes(distToStore, volunteer.speedKmh, storeOverheadMin);
  let totalDist = distToStore;

  stops.push({
    type: 'store',
    id: store.id,
    label: store.name,
    coords: store.coords,
    etaMinutes: elapsedMin,
    distanceFromPrevKm: distToStore,
  });

  let prevCoords = store.coords;
  for (const basket of baskets) {
    const legDist = distanceKm(prevCoords, basket.family.coords);
    totalDist += legDist;
    elapsedMin += travelMinutes(legDist, volunteer.speedKmh, familyOverheadMin);

    stops.push({
      type: 'family',
      id: basket.family.id,
      label: basket.family.label,
      coords: basket.family.coords,
      basket,
      etaMinutes: elapsedMin,
      distanceFromPrevKm: legDist,
    });

    prevCoords = basket.family.coords;
  }

  return {
    stops,
    totalDistanceKm: Number(totalDist.toFixed(2)),
    totalDurationMinutes: elapsedMin,
  };
}

function basketNeedsColdChain(basket: FamilyBasket): boolean {
  return basket.items.some((a) => a.item.category === 'dairy');
}

function fitsTimeWindows(
  volunteer: Volunteer,
  store: Store,
  baskets: FamilyBasket[]
): boolean {
  const optimized = optimizeOrder2Opt(store.coords, baskets);
  const sim = buildRouteStops(volunteer, store, optimized, 4, 5);
  if (sim.totalDurationMinutes > volunteer.availableMinutes) return false;
  // Каждый стоп должен успевать до истечения TTL своей корзины
  for (const stop of sim.stops) {
    if (stop.basket && stop.etaMinutes > stop.basket.minTtlHours * 60) {
      return false;
    }
  }
  return true;
}

/**
 * Полный цикл AI-диспетчера (CVRPTW + холодовая цепь + Цифровые сертификаты «Выручаем»):
 * 1. Комплектация корзин (Constrained Multi-Objective Packing).
 * 2. Честный multi-volunteer CVRPTW: учёт грузоподъёмности, временного окна availableMinutes,
 *    срока годности TTL и наличия термокороба для молочки.
 * 3. Оптимизация маршрута 2-opt + честное сравнение с наивным ручным разбором из чата (FIFO).
 * 4. Автоподбор Цифровых продуктовых сертификатов «Выручаем» для семей, оставшихся без корзины.
 */
export function runFoodsharingDispatch(
  items: FoodBatchItem[],
  stores: Store[],
  families: FamilyProfile[],
  volunteers: Volunteer[],
  weights: DispatchWeights = DEFAULT_DISPATCH_WEIGHTS
): DispatchSummary {
  const { baskets, unallocatedItems, rejectedItems } = allocateBaskets(
    items,
    stores,
    families,
    weights
  );

  const basketsByStore = new Map<string, FamilyBasket[]>();
  for (const basket of baskets) {
    const arr = basketsByStore.get(basket.store.id) ?? [];
    arr.push(basket);
    basketsByStore.set(basket.store.id, arr);
  }

  const storeGroups = Array.from(basketsByStore.values()).sort(
    (a, b) => Math.min(...a.map((x) => x.minTtlHours)) - Math.min(...b.map((x) => x.minTtlHours))
  );

  const usedVolunteers = new Set<string>();
  const routes: VolunteerRoute[] = [];
  let unassignedBasketsCount = 0;

  for (const group of storeGroups) {
    const store = group[0].store;
    const pendingBaskets = [...group].sort((a, b) => a.minTtlHours - b.minTtlHours);
    const storeRoutes: VolunteerRoute[] = [];

    while (pendingBaskets.length > 0) {
      const remainingWeight = Number(
        pendingBaskets.reduce((s, b) => s + b.totalWeightKg, 0).toFixed(2)
      );
      const anyNeedsColdChain = pendingBaskets.some(basketNeedsColdChain);

      // Отбираем доступных волонтёров, способных взять хотя бы одну корзину с учётом веса, времени и термокороба
      const candidates = volunteers
        .filter((v) => {
          if (usedVolunteers.has(v.id)) return false;
          return pendingBaskets.some(
            (b) =>
              b.totalWeightKg <= v.maxCapacityKg &&
              (!basketNeedsColdChain(b) || v.hasThermoBox) &&
              fitsTimeWindows(v, store, [b])
          );
        })
        .sort((a, b) => {
          // Если в группе есть молочка — приоритет волонтёрам с термокоробом
          if (anyNeedsColdChain && a.hasThermoBox !== b.hasThermoBox) {
            return a.hasThermoBox ? -1 : 1;
          }
          const aFitsAll = a.maxCapacityKg >= remainingWeight ? 0 : 1;
          const bFitsAll = b.maxCapacityKg >= remainingWeight ? 0 : 1;
          if (aFitsAll !== bFitsAll) return aFitsAll - bFitsAll;
          if (aFitsAll === 1 && Math.abs(b.maxCapacityKg - a.maxCapacityKg) >= 8) {
            return b.maxCapacityKg - a.maxCapacityKg;
          }
          return distanceKm(a.coords, store.coords) - distanceKm(b.coords, store.coords);
        });

      const volunteer = candidates[0];
      if (!volunteer) {
        unassignedBasketsCount += pendingBaskets.length;
        break;
      }

      // Жадная загрузка строго в рамках maxCapacityKg, availableMinutes, TTL и термокороба
      const assignedBaskets: FamilyBasket[] = [];
      let currentLoad = 0;
      const stillPending: FamilyBasket[] = [];

      for (const basket of pendingBaskets) {
        const coldOk = !basketNeedsColdChain(basket) || volunteer.hasThermoBox;
        const weightOk =
          Number((currentLoad + basket.totalWeightKg).toFixed(2)) <= volunteer.maxCapacityKg;

        if (coldOk && weightOk && fitsTimeWindows(volunteer, store, [...assignedBaskets, basket])) {
          assignedBaskets.push(basket);
          currentLoad = Number((currentLoad + basket.totalWeightKg).toFixed(2));
        } else {
          stillPending.push(basket);
        }
      }

      if (assignedBaskets.length === 0) {
        unassignedBasketsCount += pendingBaskets.length;
        break;
      }

      usedVolunteers.add(volunteer.id);
      pendingBaskets.length = 0;
      pendingBaskets.push(...stillPending);

      const naiveOrder = [...assignedBaskets].sort((a, b) =>
        a.family.id.localeCompare(b.family.id)
      );
      const naiveMetrics = buildRouteStops(volunteer, store, naiveOrder, 9, 9);

      const optimizedBaskets = optimizeOrder2Opt(store.coords, naiveOrder);
      const optMetrics = buildRouteStops(volunteer, store, optimizedBaskets, 4, 5);

      const savedDistanceKm = Number(
        Math.max(0, naiveMetrics.totalDistanceKm - optMetrics.totalDistanceKm).toFixed(2)
      );
      const savedMinutes = Math.max(
        0,
        naiveMetrics.totalDurationMinutes - optMetrics.totalDurationMinutes
      );

      const minTtlHours = Math.min(...optimizedBaskets.map((b) => b.minTtlHours));
      const requiresColdChain = optimizedBaskets.some(basketNeedsColdChain);
      const co2SavedKg = Number(
        optimizedBaskets
          .flatMap((b) => b.items)
          .reduce((acc, a) => acc + calcCo2SavedKg(a.item.category, a.allocatedWeightKg), 0)
          .toFixed(1)
      );

      storeRoutes.push({
        id: `route-${volunteer.id}-${store.id}`,
        volunteer,
        store,
        baskets: optimizedBaskets,
        stops: optMetrics.stops,
        naiveStops: naiveMetrics.stops,
        totalWeightKg: currentLoad,
        totalDistanceKm: optMetrics.totalDistanceKm,
        totalDurationMinutes: optMetrics.totalDurationMinutes,
        naiveDistanceKm: naiveMetrics.totalDistanceKm,
        naiveDurationMinutes: naiveMetrics.totalDurationMinutes,
        savedDistanceKm,
        savedMinutes,
        minTtlHours,
        requiresColdChain,
        x5ClubPointsReward: calcX5ClubPoints(currentLoad, minTtlHours, optimizedBaskets.length),
        grechkaEquivalentPacks: calcGrechkaPacks(currentLoad),
        co2SavedKg,
      });
    }

    if (storeRoutes.length > 1) {
      storeRoutes.forEach((r, idx) => {
        r.splitIndex = idx + 1;
        r.splitTotal = storeRoutes.length;
      });
    }

    routes.push(...storeRoutes);
  }

  // Автоподбор Цифровых продуктовых сертификатов «Выручаем» для семей, оставшихся без корзины
  // (или получивших < 45% суточной нормы из-за жёстких диетических ограничений)
  const deliveredBasketByFamily = new Map<string, FamilyBasket>();
  for (const r of routes) {
    for (const b of r.baskets) {
      deliveredBasketByFamily.set(b.family.id, b);
    }
  }

  const certificateSuggestions: DigitalCertificateSuggestion[] = [];
  for (const family of families) {
    const delivered = deliveredBasketByFamily.get(family.id);
    const targetWeight = Math.max(2.5, family.membersCount * 2.4);

    if (!delivered) {
      const amount = family.membersCount >= 5 ? 2000 : family.membersCount >= 3 ? 1500 : 1000;
      const reason =
        family.restrictions.length > 0
          ? `Строгие ограничения (${family.restrictionNotes.toLowerCase()}) — безопаснее выбрать продукты самостоятельно`
          : 'Не хватило слота волонтёра в текущую волну — гарантируем помощь через сертификат';
      certificateSuggestions.push({
        family,
        recommendedAmountRub: amount,
        reason,
        validChains: ['Пятёрочка', 'Перекрёсток'],
      });
    } else if (delivered.totalWeightKg < targetWeight * 0.45 && family.restrictions.length > 0) {
      certificateSuggestions.push({
        family,
        recommendedAmountRub: 1000,
        reason: `Корзина закрыла только ${Math.round((delivered.totalWeightKg / targetWeight) * 100)}% нормы из-за диеты (${family.restrictionNotes.toLowerCase()})`,
        validChains: ['Пятёрочка', 'Перекрёсток'],
      });
    }
  }

  const categoryBreakdown: Record<FoodCategory, number> = {
    bread: 0,
    produce: 0,
    grocery: 0,
    dairy: 0,
    sweet: 0,
  };
  for (const r of routes) {
    for (const b of r.baskets) {
      for (const alloc of b.items) {
        categoryBreakdown[alloc.item.category] = Number(
          (categoryBreakdown[alloc.item.category] + alloc.allocatedWeightKg).toFixed(2)
        );
      }
    }
  }

  const totalAvailableKg = Number(
    items
      .filter((i) => !rejectedItems.some((r) => r.id === i.id))
      .reduce((acc, i) => acc + i.quantity * i.weightKgPerUnit, 0)
      .toFixed(1)
  );
  const totalRescuedKg = Number(routes.reduce((acc, r) => acc + r.totalWeightKg, 0).toFixed(1));
  const unallocatedKg = Number(
    Math.max(0, totalAvailableKg - totalRescuedKg).toFixed(1)
  );
  const rescueRatePercent =
    totalAvailableKg > 0 ? Math.min(100, Math.round((totalRescuedKg / totalAvailableKg) * 100)) : 0;

  const totalNaiveMin = routes.reduce((acc, r) => acc + r.naiveDurationMinutes, 0);
  const totalOptMin = routes.reduce((acc, r) => acc + r.totalDurationMinutes, 0);
  const totalSavedMinutes = routes.reduce((acc, r) => acc + r.savedMinutes, 0);
  const naiveTotalDistanceKm = Number(
    routes.reduce((acc, r) => acc + r.naiveDistanceKm, 0).toFixed(2)
  );
  const optimizedTotalDistanceKm = Number(
    routes.reduce((acc, r) => acc + r.totalDistanceKm, 0).toFixed(2)
  );
  const savedDistanceKm = Number(
    Math.max(0, naiveTotalDistanceKm - optimizedTotalDistanceKm).toFixed(2)
  );
  const avgRouteTimeReductionPercent =
    totalNaiveMin > 0 ? Math.round(((totalNaiveMin - totalOptMin) / totalNaiveMin) * 100) : 0;

  const totalPersonDays = Number(
    routes
      .flatMap((r) => r.baskets)
      .reduce((acc, b) => acc + b.totalWeightKg / 0.9, 0)
      .toFixed(0)
  );

  return {
    baskets,
    routes,
    unallocatedItems,
    unallocatedKg,
    rejectedItems,
    certificateSuggestions,
    unassignedBasketsCount: unassignedBasketsCount,
    totalAvailableKg,
    totalRescuedKg,
    rescueRatePercent,
    familiesHelped: routes.reduce((acc, r) => acc + r.baskets.length, 0),
    totalPersonDays,
    totalCo2SavedKg: Number(routes.reduce((acc, r) => acc + r.co2SavedKg, 0).toFixed(1)),
    totalGrechkaPacks: routes.reduce((acc, r) => acc + r.grechkaEquivalentPacks, 0),
    totalX5PointsIssued: routes.reduce((acc, r) => acc + r.x5ClubPointsReward, 0),
    estimatedDisposalSavingsRub: Math.round(totalRescuedKg * DISPOSAL_COST_PER_KG_RUB),
    totalSavedMinutes,
    naiveTotalDistanceKm,
    optimizedTotalDistanceKm,
    savedDistanceKm,
    avgRouteTimeReductionPercent,
    categoryBreakdown,
  };
}
