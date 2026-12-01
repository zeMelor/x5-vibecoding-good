import { KindnessBasketResult } from '../algorithms/kindnessCalc';
import { DietaryTag, VolunteerRoute } from '../types';
import {
  formatNum,
  HOUSEHOLD_LABELS,
  pluralize,
  pluralizeFamilies,
  TAG_LABELS,
  TRANSPORT_LABELS,
} from '../data/mockData';

export function formatUnitRu(qty: number, unit: string): string {
  if (unit === 'сет') return pluralize(qty, 'сетка', 'сетки', 'сеток');
  if (unit === 'пач') return pluralize(qty, 'пачка', 'пачки', 'пачек');
  if (unit === 'уп') return pluralize(qty, 'упаковка', 'упаковки', 'упаковок');
  if (unit === 'бут') return pluralize(qty, 'бутылка', 'бутылки', 'бутылок');
  if (unit === 'шт') return `${qty} шт.`;
  return `${qty} ${unit}`;
}

export interface KindnessPrintParams {
  budgetRub: number;
  familyMembers: number;
  restrictions: DietaryTag[];
  noStove: boolean;
  recipientLabel?: string;
  date?: Date;
}

export interface KindnessA4Model {
  title: string;
  dateLabel: string;
  recipientSummary: string;
  constraintsLabel: string;
  budgetLabel: string;
  totalRubLabel: string;
  remainingRubLabel: string;
  weightLabel: string;
  personDaysLabel: string;
  daysForFamilyLabel: string;
  proteinNormLabel: string;
  x5PointsLabel: string;
  rows: Array<{
    index: number;
    name: string;
    group: string;
    qtyText: string;
    weightText: string;
    kcalText: string;
    unitPriceText: string;
    subtotalRubText: string;
  }>;
}

export function buildKindnessShoppingText(
  basket: KindnessBasketResult,
  params: KindnessPrintParams
): string {
  const details: string[] = [
    `бюджет ${params.budgetRub.toLocaleString('ru-RU')} ₽`,
    pluralize(params.familyMembers, 'человек', 'человека', 'человек'),
  ];
  if (params.recipientLabel) {
    details.unshift(params.recipientLabel);
  }
  if (params.restrictions.length > 0) {
    details.push(
      `без: ${params.restrictions.map((r) => TAG_LABELS[r].toLowerCase()).join(', ')}`
    );
  }
  if (params.noStove) {
    details.push('без плиты (только чайник)');
  }

  const header = `Корзина доброты (${details.join(', ')}):`;
  const itemsText = basket.lines.map(
    (l) =>
      `— ${l.product.name}: ${l.quantity} ${l.product.unitLabel} (${l.subtotalRub.toLocaleString('ru-RU')} ₽)`
  );
  const footer = `Итого: ${basket.totalRub.toLocaleString('ru-RU')} ₽ · ${formatNum(basket.totalWeightKg)} кг · ${pluralize(basket.personDays, 'человеко-день', 'человеко-дня', 'человеко-дней')} питания · ${basket.proteinPerPersonDayG} г белка/день.`;
  return [header, ...itemsText, footer].join('\n');
}

export function buildKindnessA4Model(
  basket: KindnessBasketResult,
  params: KindnessPrintParams
): KindnessA4Model {
  const date = params.date ?? new Date();
  const constraintParts: string[] = [];
  if (params.restrictions.length > 0) {
    constraintParts.push(
      `Исключено: ${params.restrictions.map((r) => TAG_LABELS[r].toLowerCase()).join(', ')}`
    );
  }
  if (params.noStove) {
    constraintParts.push('Нет плиты (только готовые продукты и чайник)');
  }

  const recipientSummary = params.recipientLabel
    ? `${params.recipientLabel} · ${pluralize(params.familyMembers, 'человек', 'человека', 'человек')}`
    : `Семья из ${pluralize(params.familyMembers, 'человек', 'человека', 'человек')}`;

  return {
    title: 'Лист сборки «Корзины доброты»',
    dateLabel: date.toLocaleDateString('ru-RU'),
    recipientSummary,
    constraintsLabel:
      constraintParts.length > 0 ? constraintParts.join(' · ') : 'Без ограничений по диете и готовке',
    budgetLabel: `${params.budgetRub.toLocaleString('ru-RU')} ₽`,
    totalRubLabel: `${basket.totalRub.toLocaleString('ru-RU')} ₽`,
    remainingRubLabel: `${basket.remainingBudgetRub.toLocaleString('ru-RU')} ₽`,
    weightLabel: `${formatNum(basket.totalWeightKg)} кг`,
    personDaysLabel: pluralize(basket.personDays, 'человеко-день', 'человеко-дня', 'человеко-дней'),
    daysForFamilyLabel: `${formatNum(basket.daysForFamily)} дн.`,
    proteinNormLabel: `${basket.proteinPerPersonDayG} г/день (${basket.proteinNormPercent}% нормы МР 2.3.1.0253-21)`,
    x5PointsLabel: `${basket.x5ClubPointsCost.toLocaleString('ru-RU')} б. X5 Клуба`,
    rows: basket.lines.map((line, idx) => ({
      index: idx + 1,
      name: line.product.name,
      group: line.product.group,
      qtyText: `${line.quantity} ${line.product.unitLabel}`,
      weightText: `${formatNum(line.subtotalKg)} кг`,
      kcalText: `${line.subtotalKcal.toLocaleString('ru-RU')} ккал`,
      unitPriceText: `${line.product.priceRub.toLocaleString('ru-RU')} ₽`,
      subtotalRubText: `${line.subtotalRub.toLocaleString('ru-RU')} ₽`,
    })),
  };
}

export interface RouteA4Model {
  docNumber: string;
  dateLabel: string;
  storeName: string;
  storeAddress: string;
  checkoutCode: string;
  volunteerName: string;
  volunteerOrg: string;
  transportLabel: string;
  coldChainLabel: string;
  totalWeightLabel: string;
  totalDistanceLabel: string;
  totalDurationLabel: string;
  familiesCountLabel: string;
  stops: Array<{
    stepNumber: number;
    familyLabel: string;
    membersLabel: string;
    etaLabel: string;
    weightLabel: string;
    dietAndHousehold: string;
    itemsSummary: string[];
    recipeTitle: string;
    recipeSteps: string;
  }>;
}

export function buildRouteA4Model(route: VolunteerRoute, date: Date = new Date()): RouteA4Model {
  const familyStops = route.stops.filter((s) => s.type === 'family' && s.basket);
  return {
    docNumber: `АПП-${route.store.id.toUpperCase()}-${date.getFullYear()}`,
    dateLabel: date.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    storeName: route.store.name,
    storeAddress: route.store.address,
    checkoutCode: 'X5-842',
    volunteerName: route.volunteer.name,
    volunteerOrg: route.volunteer.organization,
    transportLabel: TRANSPORT_LABELS[route.volunteer.transport] ?? route.volunteer.transport,
    coldChainLabel: route.requiresColdChain
      ? 'Требуется термокороб (молочная продукция)'
      : 'Обычный режим (сухой и свежий ассортимент)',
    totalWeightLabel: `${formatNum(route.totalWeightKg)} кг`,
    totalDistanceLabel: `${formatNum(route.totalDistanceKm)} км`,
    totalDurationLabel: `${route.totalDurationMinutes} мин`,
    familiesCountLabel: pluralizeFamilies(route.baskets.length),
    stops: familyStops.map((stop, idx) => {
      const b = stop.basket!;
      const noteParts: string[] = [];
      if (b.family.restrictions.length > 0) {
        noteParts.push(b.family.restrictionNotes);
      }
      for (const hc of b.family.householdConstraints ?? []) {
        noteParts.push(HOUSEHOLD_LABELS[hc] ?? hc);
      }
      return {
        stepNumber: idx + 1,
        familyLabel: b.family.label,
        membersLabel: pluralize(b.family.membersCount, 'человек', 'человека', 'человек'),
        etaLabel: `через ${stop.etaMinutes} мин (${formatNum(stop.distanceFromPrevKm)} км)`,
        weightLabel: `${formatNum(b.totalWeightKg)} кг`,
        dietAndHousehold: noteParts.length > 0 ? noteParts.join(' · ') : 'Стандартный набор',
        itemsSummary: b.items.map(
          (a) => `${a.item.name} — ${formatUnitRu(a.allocatedUnits, a.item.unit)}`
        ),
        recipeTitle: b.clearRecipe.title,
        recipeSteps: b.clearRecipe.steps,
      };
    }),
  };
}
