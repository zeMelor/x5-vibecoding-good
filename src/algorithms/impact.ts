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

/** Средняя стоимость утилизации 1 кг просрочки + логистики для ритейла (₽) */
export const DISPOSAL_COST_PER_KG_RUB = 145;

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
  disposalSavingsMlnRub: number;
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
 * Линейный прозрачный расчёт эффекта пилота и масштабирования X5 на основе фактической волны.
 */
export function projectPilotScale(
  input: {
    totalRescuedKg: number;
    totalCo2SavedKg: number;
    totalPersonDays: number;
    activeStoresCount: number;
  },
  scenario: PilotScaleScenario
): PilotScaleProjection {
  const denom = Math.max(1, input.activeStoresCount);
  const avgKgPerStoreWave = Number((input.totalRescuedKg / denom).toFixed(1));
  const avgCo2PerStoreWave = input.totalCo2SavedKg / denom;
  const avgPersonDaysPerStoreWave = input.totalPersonDays / denom;

  const totalWaves = scenario.storesCount * scenario.wavesPerMonth * scenario.months;
  const totalRescuedKg = (input.totalRescuedKg / denom) * totalWaves;
  const totalCo2Kg = avgCo2PerStoreWave * totalWaves;
  const totalSavingsRub = totalRescuedKg * DISPOSAL_COST_PER_KG_RUB;

  return {
    scenario,
    avgKgPerStoreWave,
    totalWaves,
    rescuedTons: Number((totalRescuedKg / 1000).toFixed(1)),
    personDays: Math.round(avgPersonDaysPerStoreWave * totalWaves),
    disposalSavingsMlnRub: Number((totalSavingsRub / 1_000_000).toFixed(1)),
    co2SavedTons: Number((totalCo2Kg / 1000).toFixed(1)),
    grechkaPacks: Math.round(totalRescuedKg / GRECHKA_PACK_WEIGHT_KG),
  };
}
