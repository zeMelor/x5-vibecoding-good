import { FoodCategory } from '../types';

const CO2_PER_KG: Record<FoodCategory, number> = {
  bread: 1.5,
  produce: 2.0,
  grocery: 1.6,
  dairy: 3.6,
  sweet: 2.2,
};

/** 1 условная «пачка гречки» = 0.8 кг спасённого базового рациона */
export const GRECHKA_PACK_WEIGHT_KG = 0.8;

/** Средняя товарная ценность 1 кг переданной помощи в 2026 г. (ориентир отчёта «Выручаем» 2025: 136 ₽/кг) */
export const DISPOSAL_COST_PER_KG_RUB = 145;

/** Прямая стоимость вывоза и утилизации 1 кг просрочки на полигоне (ТКО + логистика, ₽) */
export const LANDFILL_DISPOSAL_PER_KG_RUB = 12;

/** Льготная ставка НДС на базовые социально значимые продукты при безвозмездной передаче (ст. 146 НК РФ) */
export const FOOD_TRANSFER_VAT_RATE = 0.1;

export function calcCo2SavedKg(category: FoodCategory, weightKg: number): number {
  return Number((weightKg * (CO2_PER_KG[category] ?? 2.2)).toFixed(2));
}

export function calcGrechkaPacks(weightKg: number): number {
  return Math.max(1, Math.round(weightKg / GRECHKA_PACK_WEIGHT_KG));
}

export function calcX5ClubPoints(weightKg: number, minTtlHours: number, stopsCount: number): number {
  const base = 50;
  const weightBonus = Math.round(weightKg * 15);
  const urgencyBonus = minTtlHours < 4 ? 50 : 0;
  const stopsBonus = stopsCount * 20;
  return base + weightBonus + urgencyBonus + stopsBonus;
}

export interface PilotScaleScenario {
  id: 'pilot' | 'region' | 'network';
  label: string;
  shortLabel: string;
  storesCount: number;
  wavesPerMonth: number;
  months: number;
  description: string;
}

export interface PilotScaleProjection {
  scenario: PilotScaleScenario;
  avgKgPerStoreWave: number;
  totalWaves: number;
  rescuedTons: number;
  personDays: number;
  /** Товарный эквивалент переданной помощи семьям (млн ₽, по 145 ₽/кг) */
  disposalSavingsMlnRub: number;
  /** Прямая экономия на вывозе и утилизации ТКО (млн ₽, по 12 ₽/кг) */
  landfillAvoidedMlnRub: number;
  /** Налоговая нагрузка НДС 10% при передаче (0 при отмене НДС) */
  vatBurdenMlnRub: number;
  /** Чистый финансовый баланс для сети X5 (утилизация минус НДС, млн ₽) */
  netRetailBalanceMlnRub: number;
  vatExempt: boolean;
  co2SavedTons: number;
  grechkaPacks: number;
}

export const PILOT_SCENARIOS: PilotScaleScenario[] = [
  {
    id: 'pilot',
    label: 'Пилот · 100 магазинов / мес',
    shortLabel: 'Пилот (100 маг.)',
    storesCount: 100,
    wavesPerMonth: 26,
    months: 1,
    description: 'Городской пилот «Пятёрочки» и «Перекрёстка», 26 вечерних смен в месяц',
  },
  {
    id: 'region',
    label: 'Регион · 500 магазинов / кв.',
    shortLabel: 'Регион (500 маг.)',
    storesCount: 500,
    wavesPerMonth: 26,
    months: 3,
    description: 'Квартальное внедрение в федеральном округе',
  },
  {
    id: 'network',
    label: 'Сеть · 1 000 магазинов / год',
    shortLabel: 'Сеть (1 000 маг.)',
    storesCount: 1000,
    wavesPerMonth: 26,
    months: 12,
    description: 'Годовой эффект на 1 000 торговых точек экосистемы X5',
  },
];

/**
 * Линейный прозрачный расчёт эффекта пилота и масштабирования X5 на основе фактической волны,
 * включая реальный налоговый режим (НДС 10% на безвозмездную передачу vs освобождение от НДС).
 */
export function projectPilotScale(
  input: {
    totalRescuedKg: number;
    totalCo2SavedKg: number;
    totalPersonDays: number;
    activeStoresCount: number;
  },
  scenario: PilotScaleScenario,
  options: { vatExempt?: boolean } = {}
): PilotScaleProjection {
  const vatExempt = Boolean(options.vatExempt);
  const denom = Math.max(1, input.activeStoresCount);
  const avgKgPerStoreWave = Number((input.totalRescuedKg / denom).toFixed(1));
  const avgCo2PerStoreWave = input.totalCo2SavedKg / denom;
  const avgPersonDaysPerStoreWave = input.totalPersonDays / denom;

  const totalWaves = scenario.storesCount * scenario.wavesPerMonth * scenario.months;
  const totalRescuedKg = (input.totalRescuedKg / denom) * totalWaves;
  const totalCo2Kg = avgCo2PerStoreWave * totalWaves;
  const foodValueRub = totalRescuedKg * DISPOSAL_COST_PER_KG_RUB;
  const landfillAvoidedRub = totalRescuedKg * LANDFILL_DISPOSAL_PER_KG_RUB;
  const vatBurdenRub = vatExempt ? 0 : foodValueRub * FOOD_TRANSFER_VAT_RATE;
  const netRetailBalanceRub = landfillAvoidedRub - vatBurdenRub;

  return {
    scenario,
    avgKgPerStoreWave,
    totalWaves,
    rescuedTons: Number((totalRescuedKg / 1000).toFixed(1)),
    personDays: Math.round(avgPersonDaysPerStoreWave * totalWaves),
    disposalSavingsMlnRub: Number((foodValueRub / 1_000_000).toFixed(1)),
    landfillAvoidedMlnRub: Number((landfillAvoidedRub / 1_000_000).toFixed(2)),
    vatBurdenMlnRub: Number((vatBurdenRub / 1_000_000).toFixed(2)),
    netRetailBalanceMlnRub: Number((netRetailBalanceRub / 1_000_000).toFixed(2)),
    vatExempt,
    co2SavedTons: Number((totalCo2Kg / 1000).toFixed(1)),
    grechkaPacks: Math.round(totalRescuedKg / GRECHKA_PACK_WEIGHT_KG),
  };
}
