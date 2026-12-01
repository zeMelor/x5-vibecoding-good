import { DietaryTag } from '../types';

export interface ShelfProduct {
  id: string;
  name: string;
  group: 'Крупы и гарниры' | 'Белок и консервы' | 'Овощи и фрукты' | 'Масло и напитки';
  unitLabel: string;
  weightKg: number;
  priceRub: number;
  kcalPerUnit: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  tags: DietaryTag[];
  /** Требует ли продукт варки/готовки на плите (исключается при бытовом ограничении «Нет плиты») */
  requiresCooking?: boolean;
}

export interface KindnessBasketOptions {
  /** Нет плиты — только готовые продукты, консервы и быстрое заваривание кипятком */
  noStove?: boolean;
}

export interface RecipientPreset {
  id: string;
  title: string;
  subtitle: string;
  budgetRub: number;
  familyMembers: number;
  restrictions: DietaryTag[];
  noStove: boolean;
}

/** 5 типовых шаблонов получателей фонда «Выручаем» */
export const RECIPIENT_PRESETS: RecipientPreset[] = [
  {
    id: 'pensioner',
    title: 'Пенсионер',
    subtitle: '1 чел. · без сахара',
    budgetRub: 1500,
    familyMembers: 1,
    restrictions: ['sugar'],
    noStove: false,
  },
  {
    id: 'family-2-1',
    title: 'Семья 2+1',
    subtitle: '3 чел. · базовый рацион',
    budgetRub: 2500,
    familyMembers: 3,
    restrictions: [],
    noStove: false,
  },
  {
    id: 'large-family',
    title: 'Многодетная семья',
    subtitle: '5 чел. · запас на неделю',
    budgetRub: 4500,
    familyMembers: 5,
    restrictions: [],
    noStove: false,
  },
  {
    id: 'no-stove',
    title: 'Без плиты',
    subtitle: '1 чел. · только чайник',
    budgetRub: 1500,
    familyMembers: 1,
    restrictions: [],
    noStove: true,
  },
  {
    id: 'allergy-care',
    title: 'Особая диета',
    subtitle: '2 чел. · без глютена и лактозы',
    budgetRub: 2500,
    familyMembers: 2,
    restrictions: ['gluten', 'lactose'],
    noStove: false,
  },
];

export interface KindnessBasketLine {
  product: ShelfProduct;
  quantity: number;
  subtotalRub: number;
  subtotalKg: number;
  subtotalKcal: number;
}

export interface KindnessBasketResult {
  lines: KindnessBasketLine[];
  totalRub: number;
  remainingBudgetRub: number;
  totalWeightKg: number;
  totalKcal: number;
  totalProteinG: number;
  totalFatG: number;
  totalCarbsG: number;
  personDays: number;
  daysForFamily: number;
  kcalPerPersonPerDay: number;
  /** Среднее количество белка на 1 человеко-день (норма Роспотребнадзора МР 2.3.1.0253-21 ~65 г) */
  proteinPerPersonDayG: number;
  /** Процент закрытия нормы белка (защита от «скрытого голода») */
  proteinNormPercent: number;
  /** Для сравнения: сколько белка на человеко-день даёт типичная корзина из одной гречки и макарон */
  baselineGrainOnlyProteinG: number;
  grechkaPacksEquivalent: number;
  x5ClubPointsCost: number;
  noStoveApplied: boolean;
}

/** Реалистичный ассортимент долгого хранения «Пятёрочки» для акции «Корзина доброты» */
export const KINDNESS_CATALOG: ShelfProduct[] = [
  {
    id: 'k-buckwheat',
    name: 'Гречка ядрица, 800 г',
    group: 'Крупы и гарниры',
    unitLabel: 'пач.',
    weightKg: 0.8,
    priceRub: 84,
    kcalPerUnit: 2640,
    proteinG: 101,
    fatG: 26,
    carbsG: 496,
    tags: [],
    requiresCooking: true,
  },
  {
    id: 'k-rice',
    name: 'Рис круглозёрный, 800 г',
    group: 'Крупы и гарниры',
    unitLabel: 'пач.',
    weightKg: 0.8,
    priceRub: 96,
    kcalPerUnit: 2750,
    proteinG: 56,
    fatG: 5,
    carbsG: 624,
    tags: [],
    requiresCooking: true,
  },
  {
    id: 'k-pasta',
    name: 'Макароны из твёрдых сортов, 450 г',
    group: 'Крупы и гарниры',
    unitLabel: 'пач.',
    weightKg: 0.45,
    priceRub: 68,
    kcalPerUnit: 1575,
    proteinG: 54,
    fatG: 7,
    carbsG: 320,
    tags: ['gluten'],
    requiresCooking: true,
  },
  {
    id: 'k-oats',
    name: 'Овсяные хлопья, 500 г',
    group: 'Крупы и гарниры',
    unitLabel: 'пач.',
    weightKg: 0.5,
    priceRub: 59,
    kcalPerUnit: 1760,
    proteinG: 62,
    fatG: 31,
    carbsG: 305,
    tags: ['gluten'],
    requiresCooking: false,
  },
  {
    id: 'k-crispbread',
    name: 'Хлебцы гречневые, 100 г',
    group: 'Крупы и гарниры',
    unitLabel: 'уп.',
    weightKg: 0.1,
    priceRub: 64,
    kcalPerUnit: 330,
    proteinG: 12,
    fatG: 3,
    carbsG: 62,
    tags: [],
    requiresCooking: false,
  },
  {
    id: 'k-beans',
    name: 'Фасоль натуральная в банке, 400 г',
    group: 'Белок и консервы',
    unitLabel: 'бан.',
    weightKg: 0.4,
    priceRub: 89,
    kcalPerUnit: 420,
    proteinG: 28,
    fatG: 2,
    carbsG: 68,
    tags: [],
  },
  {
    id: 'k-fish',
    name: 'Скумбрия натуральная (консервы), 245 г',
    group: 'Белок и консервы',
    unitLabel: 'бан.',
    weightKg: 0.25,
    priceRub: 159,
    kcalPerUnit: 510,
    proteinG: 46,
    fatG: 36,
    carbsG: 0,
    tags: [],
  },
  {
    id: 'k-chicken-stew',
    name: 'Тушёная индейка (высший сорт), 325 г',
    group: 'Белок и консервы',
    unitLabel: 'бан.',
    weightKg: 0.33,
    priceRub: 219,
    kcalPerUnit: 580,
    proteinG: 52,
    fatG: 41,
    carbsG: 0,
    tags: [],
  },
  {
    id: 'k-milk-uht',
    name: 'Молоко ультрапастеризованное 2,5%, 1 л',
    group: 'Белок и консервы',
    unitLabel: 'уп.',
    weightKg: 1.0,
    priceRub: 92,
    kcalPerUnit: 530,
    proteinG: 29,
    fatG: 25,
    carbsG: 47,
    tags: ['lactose'],
  },
  {
    id: 'k-peas',
    name: 'Зелёный горошек (консервы), 400 г',
    group: 'Овощи и фрукты',
    unitLabel: 'бан.',
    weightKg: 0.4,
    priceRub: 79,
    kcalPerUnit: 290,
    proteinG: 16,
    fatG: 1,
    carbsG: 52,
    tags: [],
  },
  {
    id: 'k-apples',
    name: 'Яблоки сезонные, 1 кг',
    group: 'Овощи и фрукты',
    unitLabel: 'кг',
    weightKg: 1.0,
    priceRub: 129,
    kcalPerUnit: 470,
    proteinG: 4,
    fatG: 4,
    carbsG: 98,
    tags: [],
  },
  {
    id: 'k-potatoes',
    name: 'Картофель мытый, 2 кг',
    group: 'Овощи и фрукты',
    unitLabel: 'сет.',
    weightKg: 2.0,
    priceRub: 118,
    kcalPerUnit: 1540,
    proteinG: 40,
    fatG: 8,
    carbsG: 326,
    tags: [],
    requiresCooking: true,
  },
  {
    id: 'k-oil',
    name: 'Масло подсолнечное рафинированное, 0,9 л',
    group: 'Масло и напитки',
    unitLabel: 'бут.',
    weightKg: 0.85,
    priceRub: 139,
    kcalPerUnit: 7400,
    proteinG: 0,
    fatG: 820,
    carbsG: 0,
    tags: [],
  },
  {
    id: 'k-tea',
    name: 'Чай чёрный листовой, 100 г',
    group: 'Масло и напитки',
    unitLabel: 'пач.',
    weightKg: 0.1,
    priceRub: 115,
    kcalPerUnit: 0,
    proteinG: 0,
    fatG: 0,
    carbsG: 0,
    tags: [],
  },
  {
    id: 'k-biscuits',
    name: 'Печенье овсяное с орехами, 300 г',
    group: 'Масло и напитки',
    unitLabel: 'уп.',
    weightKg: 0.3,
    priceRub: 85,
    kcalPerUnit: 1310,
    proteinG: 20,
    fatG: 44,
    carbsG: 208,
    tags: ['gluten', 'sugar', 'nuts'],
  },
];

const GROUP_ORDER: ShelfProduct['group'][] = [
  'Крупы и гарниры',
  'Белок и консервы',
  'Овощи и фрукты',
  'Масло и напитки',
];

/**
 * Собирает сбалансированную «Корзину доброты» под бюджет, размер семьи и диету:
 * 1. Строго исключает товары с запрещёнными аллергенами/диетическими тегами.
 * 2. Обеспечивает присутствие всех 4 пищевых групп (крупы, белок, овощи, масло/напитки)
 *    с учётом разумного лимита по маслу/чаю, затем балансирует белок и калорийность.
 * 3. Никогда не превышает заданный бюджет.
 */
export function buildKindnessBasket(
  budgetRub: number,
  familyMembers: number,
  restrictions: DietaryTag[],
  options: KindnessBasketOptions = {}
): KindnessBasketResult {
  const safeBudget = Math.max(0, Math.round(budgetRub));
  const members = Math.max(1, Math.round(familyMembers));
  const noStove = Boolean(options.noStove);
  const allowed = KINDNESS_CATALOG.filter(
    (p) =>
      !p.tags.some((t) => restrictions.includes(t)) &&
      (!noStove || !p.requiresCooking)
  );

  const counts = new Map<string, number>();
  let spent = 0;

  const canBuy = (p: ShelfProduct, maxCap: number): boolean => {
    const curr = counts.get(p.id) ?? 0;
    return curr < maxCap && spent + p.priceRub <= safeBudget;
  };

  const buy = (p: ShelfProduct) => {
    counts.set(p.id, (counts.get(p.id) ?? 0) + 1);
    spent += p.priceRub;
  };

  // Проход 1: по 1 базовому продукту из каждой группы для сбалансированного рациона
  for (const group of GROUP_ORDER) {
    const candidates = allowed
      .filter((p) => p.group === group)
      .sort((a, b) => a.priceRub - b.priceRub);
    for (const item of candidates) {
      if (canBuy(item, 1)) {
        buy(item);
        break;
      }
    }
  }

  // Проход 2: циклически добираем крупы, белок и овощи, держа баланс БЖУ и лимиты на масло/чай
  const maxByProduct = (p: ShelfProduct): number => {
    if (p.id === 'k-oil' || p.id === 'k-tea') return Math.max(1, Math.ceil(members / 3));
    if (p.group === 'Масло и напитки') return 2;
    return Math.max(2, members * 2);
  };

  let progress = true;
  let guard = 0;
  while (progress && guard < 120) {
    progress = false;
    guard++;

    const priorityGroups: ShelfProduct['group'][] = [
      'Белок и консервы',
      'Крупы и гарниры',
      'Овощи и фрукты',
      'Масло и напитки',
    ];

    for (const group of priorityGroups) {
      const candidates = allowed
        .filter((p) => p.group === group && canBuy(p, maxByProduct(p)))
        .sort((a, b) => {
          const countDiff = (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0);
          if (countDiff !== 0) return countDiff;
          // Приоритет более белковым и питательным на рубль
          const scoreA = (a.proteinG * 8 + a.kcalPerUnit * 0.04) / a.priceRub;
          const scoreB = (b.proteinG * 8 + b.kcalPerUnit * 0.04) / b.priceRub;
          return scoreB - scoreA;
        });

      if (candidates[0]) {
        buy(candidates[0]);
        progress = true;
      }
    }
  }

  const lines: KindnessBasketLine[] = [];
  let totalWeightKg = 0;
  let totalKcal = 0;
  let totalProteinG = 0;
  let totalFatG = 0;
  let totalCarbsG = 0;

  for (const product of allowed) {
    const qty = counts.get(product.id) ?? 0;
    if (qty <= 0) continue;
    const subtotalRub = qty * product.priceRub;
    const subtotalKg = Number((qty * product.weightKg).toFixed(2));
    const subtotalKcal = qty * product.kcalPerUnit;

    lines.push({
      product,
      quantity: qty,
      subtotalRub,
      subtotalKg,
      subtotalKcal,
    });

    totalWeightKg += subtotalKg;
    totalKcal += subtotalKcal;
    totalProteinG += qty * product.proteinG;
    totalFatG += qty * product.fatG;
    totalCarbsG += qty * product.carbsG;
  }

  totalWeightKg = Number(totalWeightKg.toFixed(1));
  // Норма суточного рациона: ~2000 ккал/день на человека
  const personDays = totalKcal > 0 ? Math.max(1, Math.round(totalKcal / 2000)) : 0;
  const daysForFamily = personDays > 0 ? Number((personDays / members).toFixed(1)) : 0;
  const kcalPerPersonPerDay =
    daysForFamily > 0 ? Math.round(totalKcal / (members * Math.max(1, daysForFamily))) : 0;
  const proteinPerPersonDayG = personDays > 0 ? Math.round(totalProteinG / personDays) : 0;
  const proteinNormPercent = Math.min(100, Math.round((proteinPerPersonDayG / 65) * 100));

  return {
    lines,
    totalRub: spent,
    remainingBudgetRub: safeBudget - spent,
    totalWeightKg,
    totalKcal,
    totalProteinG,
    totalFatG,
    totalCarbsG,
    personDays,
    daysForFamily,
    kcalPerPersonPerDay,
    proteinPerPersonDayG,
    proteinNormPercent,
    baselineGrainOnlyProteinG: 42,
    grechkaPacksEquivalent: totalWeightKg > 0 ? Math.max(1, Math.round(totalWeightKg / 0.8)) : 0,
    x5ClubPointsCost: spent * 10, // 10 баллов X5 Клуба = 1 ₽
    noStoveApplied: noStove,
  };
}
