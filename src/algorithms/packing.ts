import {
  AllocatedItem,
  DispatchWeights,
  FamilyBasket,
  FamilyProfile,
  FoodBatchItem,
  FoodCategory,
  Store,
} from '../types';
import {
  CATEGORY_LABELS,
  DEFAULT_DISPATCH_WEIGHTS,
  formatNum,
  HOUSEHOLD_LABELS,
} from '../data/mockData';
import { distanceKm } from './geo';
import { buildClearRecipe } from './recipes';

const FORBIDDEN_PATTERNS: { pattern: RegExp; reason: string }[] = [
  {
    pattern: /сыр(ая|ое|ой|ую)|куриц|мяс|фарш|рыб|кревет|свинин|говядин/i,
    reason: 'Регламент X5: сырое мясо/рыба не допускаются к фудшерингу',
  },
  {
    pattern: /алкогол|вино|пиво|водк|коньяк|виски|шампанск/i,
    reason: 'Регламент X5: алкогольная продукция запрещена',
  },
  {
    pattern: /детск(ое|ого|ая|ие|их)\s+(питан|пюре|смес)|молочн(ая|ой|ые)\s+смес|каш[аиу]\s+детск/i,
    reason: 'Регламент X5: детское питание не передаётся в фудшеринг',
  },
  {
    pattern: /просроч/i,
    reason: 'Регламент X5: истёкший срок годности (TTL ≤ 0)',
  },
  {
    pattern: /поврежд|вздут|плесен|испорч/i,
    reason: 'Регламент X5: нарушение целостности упаковки или порча',
  },
];

const REQUIRES_STOVE_PATTERN = /картофел|рис|гречк|макарон|круп/i;

/**
 * Детерминированный валидатор регламента фудшеринга X5:
 * проверяет TTL, запрещённые категории (мясо/рыба/алкоголь/брак) и требование холодовой цепи для молочки.
 */
export function validateFoodSafety(item: FoodBatchItem, store?: Store): string | undefined {
  if (item.ttlHours <= 0) {
    return 'Регламент X5: истёкший срок годности (TTL ≤ 0)';
  }
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.pattern.test(item.name)) {
      return rule.reason;
    }
  }
  if (item.category === 'dairy' && store && !store.hasColdChain) {
    return `Регламент X5 (холодовая цепь): молочная продукция не передаётся из «${store.chain}» без термозоны`;
  }
  return item.rejectedReason;
}

export interface DispositionAdvice {
  action: 'reject' | 'foodsharing' | 'markdown_or_foodsharing';
  label: string;
  hint: string;
}

const COSMETIC_DEFECT_PATTERN = /помята|дефект\s+вида|пятнышк|нетоварн/i;

/**
 * Операционная развилка директора «Пятёрочки» / даркстора X5:
 * разделяет брак, приоритетный фудшеринг (скоропорт < 24 ч или дефект внешнего вида в дарксторе)
 * и позиции с запасом >= 24 ч, которые магазин может сначала выставить в уценку -30%.
 */
export function getDispositionAdvice(item: FoodBatchItem, store?: Store): DispositionAdvice {
  const reason = validateFoodSafety(item, store);
  if (reason) {
    return {
      action: 'reject',
      label: 'Заблокировано',
      hint: reason,
    };
  }

  if (COSMETIC_DEFECT_PATTERN.test(item.name)) {
    return {
      action: 'foodsharing',
      label: 'В фудшеринг (дефект вида)',
      hint: 'Онлайн-клиент не примет помятую коробку, но продукт герметичен и безопасен',
    };
  }

  if (item.ttlHours < 24) {
    return {
      action: 'foodsharing',
      label: 'В фудшеринг сейчас',
      hint: 'Остаток срока меньше суток, приоритетная передача в текущую волну',
    };
  }

  return {
    action: 'markdown_or_foodsharing',
    label: 'Уценка −30% или фонд',
    hint: 'Запас от 24 ч: можно выставить в уценку на полке или сразу передать в фонд',
  };
}

function hasRestrictionConflict(item: FoodBatchItem, family: FamilyProfile): boolean {
  return item.tags.some((t) => family.restrictions.includes(t));
}

/**
 * Проверка бытовых условий получателя (идея «Можно дома»):
 * - no_fridge: исключаем молочную продукцию и скоропорт с коротким хранением (< 5 ч)
 * - no_stove: исключаем продукты, требующие долгой варки (сырой картофель, рис, гречка, макароны)
 */
export function hasHouseholdConflict(item: FoodBatchItem, family: FamilyProfile): boolean {
  const hc = family.householdConstraints ?? [];
  if (hc.length === 0) return false;

  if (hc.includes('no_fridge') && (item.category === 'dairy' || item.ttlHours < 5)) {
    return true;
  }
  if (hc.includes('no_stove') && REQUIRES_STOVE_PATTERN.test(item.name)) {
    return true;
  }
  return false;
}

/**
 * Constrained Multi-Objective Basket Packing с территориальным Вороной-зонированием:
 * 1. Отсеивает небезопасные позиции по регламенту X5 (включая контроль холодовой цепи).
 * 2. Территориально закрепляет каждую семью за ближайшим магазином, где есть совместимые позиции,
 *    чтобы все магазины сети равномерно закрывали свои районы без лишних кросс-городских пробегов.
 * 3. Проверяет жёсткие ограничения (диеты/аллергии, бытовые условия без плиты/холодильника, радиус скоропорта, баланс).
 * 4. Максимизирует срочность, справедливость очереди и баланс рациона по весам DispatchWeights.
 */
export function allocateBaskets(
  items: FoodBatchItem[],
  stores: Store[],
  families: FamilyProfile[],
  weights: DispatchWeights = DEFAULT_DISPATCH_WEIGHTS
): {
  baskets: FamilyBasket[];
  unallocatedItems: FoodBatchItem[];
  rejectedItems: FoodBatchItem[];
} {
  const storeMap = new Map(stores.map((s) => [s.id, s]));
  const rejectedItems: FoodBatchItem[] = [];
  const validItems: (FoodBatchItem & { remainingUnits: number })[] = [];

  for (const rawItem of items) {
    const store = storeMap.get(rawItem.storeId);
    const reason = validateFoodSafety(rawItem, store);
    if (reason) {
      rejectedItems.push({ ...rawItem, rejectedReason: reason });
    } else if (rawItem.quantity > 0) {
      validItems.push({ ...rawItem, remainingUnits: rawItem.quantity });
    }
  }

  // Территориальное Вороной-зонирование: определяем ближайший активный магазин для каждой семьи
  // (среди магазинов, где есть хотя бы 1 совместимый товар по диете и бытовым условиям)
  const activeStoreIds = new Set(validItems.map((i) => i.storeId));
  const preferredStoreByFamily = new Map<string, string>();
  for (const family of families) {
    const compatibleStores = stores
      .filter(
        (s) =>
          activeStoreIds.has(s.id) &&
          validItems.some(
            (i) =>
              i.storeId === s.id &&
              !hasRestrictionConflict(i, family) &&
              !hasHouseholdConflict(i, family)
          )
      )
      .sort((a, b) => distanceKm(a.coords, family.coords) - distanceKm(b.coords, family.coords));

    if (compatibleStores[0]) {
      preferredStoreByFamily.set(family.id, compatibleStores[0].id);
    }
  }

  validItems.sort((a, b) => {
    const aUrg = weights.urgency >= 1.2 ? a.ttlHours : a.ttlHours * 0.3;
    const bUrg = weights.urgency >= 1.2 ? b.ttlHours : b.ttlHours * 0.3;
    return aUrg - bUrg;
  });

  const familyBaskets = new Map<
    string,
    {
      family: FamilyProfile;
      store: Store;
      items: AllocatedItem[];
      categoryWeights: Partial<Record<FoodCategory, number>>;
      totalWeightKg: number;
      targetWeightKg: number;
    }
  >();

  // Проход 1: распределяем строго внутри своего территориального кластера (ближайшего магазина)
  // Проход 2: если у семьи всё ещё пустая корзина, разрешаем резервный магазин рядом
  for (const pass of ['territorial', 'overflow'] as const) {
    for (const item of validItems) {
      if (item.remainingUnits <= 0) continue;
      const store = storeMap.get(item.storeId);
      if (!store) continue;

      let guard = 0;
      while (item.remainingUnits > 0 && guard < 200) {
        guard++;

        let bestFamily: FamilyProfile | null = null;
        let bestScore = -Infinity;

        for (const family of families) {
          // Hard constraint 1: аллергии / диабет / целиакия / лактоза
          if (hasRestrictionConflict(item, family)) continue;

          // Hard constraint 2: бытовые условия получателя (нет холодильника / нет плиты)
          if (hasHouseholdConflict(item, family)) continue;

          const preferredStoreId = preferredStoreByFamily.get(family.id);
          if (pass === 'territorial' && preferredStoreId && preferredStoreId !== store.id) {
            continue;
          }

          const dist = distanceKm(store.coords, family.coords);
          // Hard constraint 3: скоропорт (< 4 ч) только в ближнем плече <= 3.8 км
          if (item.ttlHours < 4 && dist > 3.8) continue;

          const existing = familyBaskets.get(family.id);
          if (existing && existing.store.id !== store.id) continue;

          const targetWeightKg = Math.max(2.5, family.membersCount * 2.4);
          const currentWeight = existing?.totalWeightKg ?? 0;

          if (currentWeight + item.weightKgPerUnit > targetWeightKg * 1.15) continue;

          const catWeight = existing?.categoryWeights[item.category] ?? 0;
          if (
            currentWeight > 1.5 &&
            (catWeight + item.weightKgPerUnit) / (currentWeight + item.weightKgPerUnit) > 0.55
          ) {
            continue;
          }

          const urgencyScore = 1 / Math.max(item.ttlHours, 1);
          const fairnessScore = Math.min(family.daysSinceLastHelp / 14, 1);
          const diversityBonus = catWeight === 0 ? 1.15 : 0.2;
          const fillNeedBonus = 1 - currentWeight / targetWeightKg;
          const distPenalty = dist * weights.distance;

          const score =
            weights.urgency * urgencyScore +
            weights.fairness * fairnessScore +
            weights.diversity * diversityBonus +
            0.9 * fillNeedBonus -
            distPenalty;

          if (score > bestScore) {
            bestScore = score;
            bestFamily = family;
          }
        }

        if (!bestFamily) break;

        let state = familyBaskets.get(bestFamily.id);
        if (!state) {
          state = {
            family: bestFamily,
            store,
            items: [],
            categoryWeights: {},
            totalWeightKg: 0,
            targetWeightKg: Math.max(2.5, bestFamily.membersCount * 2.4),
          };
          familyBaskets.set(bestFamily.id, state);
        }

        const existingAlloc = state.items.find((a) => a.item.id === item.id);
        if (existingAlloc) {
          existingAlloc.allocatedUnits += 1;
          existingAlloc.allocatedWeightKg = Number(
            (existingAlloc.allocatedWeightKg + item.weightKgPerUnit).toFixed(2)
          );
        } else {
          state.items.push({
            item,
            allocatedUnits: 1,
            allocatedWeightKg: Number(item.weightKgPerUnit.toFixed(2)),
          });
        }

        state.categoryWeights[item.category] =
          (state.categoryWeights[item.category] ?? 0) + item.weightKgPerUnit;
        state.totalWeightKg = Number((state.totalWeightKg + item.weightKgPerUnit).toFixed(2));
        item.remainingUnits -= 1;
      }
    }
  }

  const baskets: FamilyBasket[] = [];
  for (const state of familyBaskets.values()) {
    const uniqueCategories = Object.keys(state.categoryWeights).length;
    const diversityScore = Math.min(100, Math.round((uniqueCategories / 4) * 100));
    const minTtlHours = Math.min(...state.items.map((a) => a.item.ttlHours));
    const daysCovered = Math.max(
      1,
      Number((state.totalWeightKg / (state.family.membersCount * 0.9)).toFixed(1))
    );

    const catList = Object.keys(state.categoryWeights)
      .map((c) => CATEGORY_LABELS[c] ?? c)
      .join(', ');

    const restrictionNote =
      state.family.restrictions.length > 0
        ? ` Учтена диета: ${state.family.restrictionNotes.toLowerCase()}.`
        : '';

    const hcList = state.family.householdConstraints ?? [];
    const householdNote =
      hcList.length > 0
        ? ` Бытовые условия: ${hcList.map((h) => HOUSEHOLD_LABELS[h]?.toLowerCase() ?? h).join(', ')}.`
        : '';

    const aiExplanation = `${state.family.membersCount} чел., без доставки ${state.family.daysSinceLastHelp} дн. Набор ${formatNum(state.totalWeightKg)} кг (${catList.toLowerCase()}), примерно на ${formatNum(daysCovered)} дн.${restrictionNote}${householdNote}`;

    baskets.push({
      id: `basket-${state.family.id}`,
      family: state.family,
      store: state.store,
      items: state.items,
      totalWeightKg: state.totalWeightKg,
      daysCovered,
      minTtlHours,
      diversityScore,
      aiExplanation,
      clearRecipe: buildClearRecipe(state.items, state.family),
    });
  }

  const unallocatedItems: FoodBatchItem[] = validItems
    .filter((i) => i.remainingUnits > 0)
    .map((i) => ({ ...i, quantity: i.remainingUnits }));

  return { baskets, unallocatedItems, rejectedItems };
}
