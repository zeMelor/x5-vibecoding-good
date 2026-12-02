import { describe, expect, it } from 'vitest';
import { distanceKm, travelMinutes } from '../geo';
import {
  calcCo2SavedKg,
  calcGrechkaPacks,
  calcX5ClubPoints,
  DISPOSAL_COST_PER_KG_RUB,
  GRECHKA_PACK_WEIGHT_KG,
  PILOT_SCENARIOS,
  projectPilotScale,
} from '../impact';

describe('geo (distanceKm & travelMinutes)', () => {
  const redSquare = { lat: 55.7539, lon: 37.6208 };
  const sokolniki = { lat: 55.7892, lon: 37.6798 };
  const arbat = { lat: 55.7495, lon: 37.5906 };

  it('возвращает 0 для совпадающих координат', () => {
    expect(distanceKm(redSquare, redSquare)).toBe(0);
  });

  it('симметричен: distanceKm(a, b) === distanceKm(b, a)', () => {
    expect(distanceKm(redSquare, sokolniki)).toBe(distanceKm(sokolniki, redSquare));
  });

  it('удовлетворяет неравенству треугольника', () => {
    const ab = distanceKm(arbat, redSquare);
    const bc = distanceKm(redSquare, sokolniki);
    const ac = distanceKm(arbat, sokolniki);
    expect(ac).toBeLessThanOrEqual(Number((ab + bc + 0.02).toFixed(2)));
  });

  it('возвращает реалистичное городское расстояние с коэффициентом 1.28x', () => {
    const d = distanceKm(redSquare, sokolniki);
    expect(d).toBeGreaterThan(5);
    expect(d).toBeLessThan(9);
  });

  it('travelMinutes гарантирует минимум 2 минуты даже при нулевой дистанции и нулевой задержке', () => {
    expect(travelMinutes(0, 30, 0)).toBe(2);
  });

  it('travelMinutes растёт с увеличением дистанции и падает при росте скорости', () => {
    const shortTrip = travelMinutes(2, 15);
    const longTrip = travelMinutes(10, 15);
    const fastTrip = travelMinutes(10, 30);

    expect(longTrip).toBeGreaterThan(shortTrip);
    expect(fastTrip).toBeLessThan(longTrip);
  });

  it('travelMinutes учитывает пользовательский stopOverheadMin', () => {
    const quickStop = travelMinutes(5, 30, 2); // 10 + 2 = 12
    const slowStop = travelMinutes(5, 30, 9); // 10 + 9 = 19
    expect(quickStop).toBe(12);
    expect(slowStop).toBe(19);
  });
});

describe('impact (CO2, пачки гречки, баллы X5 Клуба)', () => {
  it('считает CO2 для всех 5 категорий, молочка даёт максимальный вклад', () => {
    expect(calcCo2SavedKg('bread', 10)).toBe(15);
    expect(calcCo2SavedKg('produce', 10)).toBe(20);
    expect(calcCo2SavedKg('grocery', 10)).toBe(16);
    expect(calcCo2SavedKg('sweet', 10)).toBe(22);
    expect(calcCo2SavedKg('dairy', 10)).toBe(36);
    expect(calcCo2SavedKg('dairy', 5)).toBeGreaterThan(calcCo2SavedKg('bread', 5));
  });

  it('возвращает 0 кг CO2 при нулевом весе', () => {
    expect(calcCo2SavedKg('produce', 0)).toBe(0);
  });

  it('конвертирует вес в условные пачки гречки по 0.8 кг с минимумом 1 пачка', () => {
    expect(GRECHKA_PACK_WEIGHT_KG).toBe(0.8);
    expect(calcGrechkaPacks(0.8)).toBe(1);
    expect(calcGrechkaPacks(8.0)).toBe(10);
    expect(calcGrechkaPacks(0.2)).toBe(1);
  });

  it('начисляет базовые 50 б. + 15 б./кг + 20 б./адрес без срочного бонуса при TTL >= 4 ч', () => {
    // 50 + round(10 * 15) + 0 + 3 * 20 = 260
    expect(calcX5ClubPoints(10, 4, 3)).toBe(260);
    expect(calcX5ClubPoints(10, 12, 3)).toBe(260);
  });

  it('добавляет срочный бонус +50 баллов при TTL < 4 ч', () => {
    expect(calcX5ClubPoints(10, 3.5, 3)).toBe(310);
    expect(calcX5ClubPoints(10, 1, 3)).toBe(310);
  });

  it('использует положительную константу стоимости утилизации ритейла', () => {
    expect(DISPOSAL_COST_PER_KG_RUB).toBe(145);
  });

  it('projectPilotScale честно масштабирует метрики от 1 волны к пилоту, региону и году сети', () => {
    const base = {
      totalRescuedKg: 60,
      totalCo2SavedKg: 120,
      totalPersonDays: 68,
      activeStoresCount: 4,
    };

    const pilot = projectPilotScale(base, PILOT_SCENARIOS[0]); // 100 * 26 * 1 = 2600
    const region = projectPilotScale(base, PILOT_SCENARIOS[1]); // 500 * 26 * 3 = 39000
    const network = projectPilotScale(base, PILOT_SCENARIOS[2]); // 1000 * 26 * 12 = 312000

    expect(pilot.avgKgPerStoreWave).toBe(15);
    expect(pilot.totalWaves).toBe(2600);
    expect(pilot.rescuedTons).toBe(39);
    expect(pilot.co2SavedTons).toBe(78);
    expect(pilot.disposalSavingsMlnRub).toBe(Number(((39000 * 145) / 1_000_000).toFixed(1)));
    expect(region.rescuedTons).toBeGreaterThan(pilot.rescuedTons);
    expect(network.rescuedTons).toBeGreaterThan(region.rescuedTons);
  });

  it('projectPilotScale честно отражает НДС-парадокс (с НДС 10% vs без НДС по инициативе X5)', () => {
    const base = {
      totalRescuedKg: 60,
      totalCo2SavedKg: 120,
      totalPersonDays: 68,
      activeStoresCount: 4,
    };

    const withVat = projectPilotScale(base, PILOT_SCENARIOS[0], { vatExempt: false });
    const withoutVat = projectPilotScale(base, PILOT_SCENARIOS[0], { vatExempt: true });

    expect(withVat.vatExempt).toBe(false);
    expect(withVat.vatBurdenMlnRub).toBeGreaterThan(withVat.landfillAvoidedMlnRub);
    expect(withVat.netRetailBalanceMlnRub).toBeLessThan(0);

    expect(withoutVat.vatExempt).toBe(true);
    expect(withoutVat.vatBurdenMlnRub).toBe(0);
    expect(withoutVat.netRetailBalanceMlnRub).toBe(withoutVat.landfillAvoidedMlnRub);
    expect(withoutVat.netRetailBalanceMlnRub).toBeGreaterThan(0);
  });

  it('projectPilotScale безопасно обрабатывает нулевой объём и activeStoresCount = 0', () => {
    const empty = projectPilotScale(
      { totalRescuedKg: 0, totalCo2SavedKg: 0, totalPersonDays: 0, activeStoresCount: 0 },
      PILOT_SCENARIOS[0]
    );
    expect(empty.rescuedTons).toBe(0);
    expect(empty.disposalSavingsMlnRub).toBe(0);
    expect(empty.personDays).toBe(0);
  });
});
