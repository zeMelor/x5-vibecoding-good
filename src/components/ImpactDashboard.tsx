import { useMemo, useState } from 'react';
import { IconArrowRight, IconCheck, IconDownload, IconHeart, IconTable } from './X5Icons';
import { DigitalCertificateSuggestion, DispatchSummary, FoodCategory } from '../types';
import {
  CATEGORY_LABELS,
  formatNum,
  pluralize,
  pluralizeAddresses,
  pluralizeFamilies,
  pluralizePoints,
  pluralizeRoutes,
} from '../data/mockData';
import {
  DISPOSAL_COST_PER_KG_RUB,
  LANDFILL_DISPOSAL_PER_KG_RUB,
  PILOT_SCENARIOS,
  PilotScaleScenario,
  projectPilotScale,
} from '../algorithms/impact';
import { StoreChainMark } from './X5Badges';

interface ImpactDashboardProps {
  summary: DispatchSummary;
  donatedPointsTotal: number;
  issuedCertFamilyIds: Set<string>;
  onIssueCertificate: (familyId: string) => void;
  onOpenInCalculator?: (cert: DigitalCertificateSuggestion) => void;
}

const CATEGORY_COLORS: Record<FoodCategory, string> = {
  produce: 'bg-x5-green',
  grocery: 'bg-x5-forest',
  bread: 'bg-x5-lime-bright',
  dairy: 'bg-x5-lilac',
  sweet: 'bg-x5-pistachio',
};

export function ImpactDashboard({
  summary,
  donatedPointsTotal,
  issuedCertFamilyIds,
  onIssueCertificate,
  onOpenInCalculator,
}: ImpactDashboardProps) {
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(summary, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vyruchaem-ai-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const header = [
      'Рейс',
      'Волонтёр',
      'Организация',
      'Транспорт',
      'Магазин',
      'Семей',
      'Вес (кг)',
      'Дистанция (км)',
      'Без оптимизации (км)',
      'Время (мин)',
      'Без оптимизации (мин)',
      'Экономия (мин)',
      'Снижение CO2 (кг)',
      'Пачки гречки',
      'Баллы X5 Клуб',
    ];

    const rows = summary.routes.map((r) => [
      r.id,
      r.volunteer.name,
      r.volunteer.organization,
      r.volunteer.transport,
      r.store.name,
      r.baskets.length,
      r.totalWeightKg,
      r.totalDistanceKm,
      r.naiveDistanceKm,
      r.totalDurationMinutes,
      r.naiveDurationMinutes,
      r.savedMinutes,
      r.co2SavedKg,
      r.grechkaEquivalentPacks,
      r.x5ClubPointsReward,
    ]);

    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';'))
        .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vyruchaem-ai-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const categoryEntries = (Object.entries(summary.categoryBreakdown) as [FoodCategory, number][])
    .filter(([, kg]) => kg > 0)
    .sort((a, b) => b[1] - a[1]);

  const donatedRub = Math.round(donatedPointsTotal / 10);

  const [scaleId, setScaleId] = useState<PilotScaleScenario['id']>('pilot');
  const [vatExempt, setVatExempt] = useState<boolean>(false);
  const activeStoresCount = useMemo(
    () => Math.max(1, new Set(summary.routes.map((r) => r.store.id)).size),
    [summary.routes]
  );
  const selectedScenario =
    PILOT_SCENARIOS.find((s) => s.id === scaleId) ?? PILOT_SCENARIOS[0];
  const projection = useMemo(
    () =>
      projectPilotScale(
        {
          totalRescuedKg: summary.totalRescuedKg,
          totalCo2SavedKg: summary.totalCo2SavedKg,
          totalPersonDays: summary.totalPersonDays,
          activeStoresCount,
        },
        selectedScenario,
        { vatExempt }
      ),
    [
      summary.totalRescuedKg,
      summary.totalCo2SavedKg,
      summary.totalPersonDays,
      activeStoresCount,
      selectedScenario,
      vatExempt,
    ]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-x5-forest sm:text-[30px] sm:leading-[1.15]">
            Итоги волны для фонда «Выручаем»
          </h1>
          <p className="mt-1 text-sm text-x5-muted">
            Социальный эффект, снижение пищевых отходов и электронные сертификаты
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-x5-border bg-white px-3.5 py-2 text-xs font-medium text-x5-forest transition hover:border-x5-forest"
          >
            <IconTable className="h-3.5 w-3.5 text-x5-green" />
            Скачать Excel (CSV)
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-x5-border bg-white px-3.5 py-2 text-xs font-medium text-x5-forest transition hover:border-x5-forest"
          >
            <IconDownload className="h-3.5 w-3.5 text-x5-green" />
            JSON
          </button>
        </div>
      </div>

      {/* Единая контрастная полоса итогов */}
      <div className="grid grid-cols-2 divide-y divide-x5-border overflow-hidden rounded-card border border-x5-border bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="bg-x5-forest px-5 py-5 text-white sm:px-6">
          <div className="text-xs text-white/70">Спасено продуктов</div>
          <div className="mt-1.5 tabular-nums text-3xl font-medium tracking-tight text-white sm:text-[34px]">
            {formatNum(summary.totalRescuedKg)} кг
          </div>
          <div className="mt-1 text-xs text-x5-lime">
            {summary.rescueRatePercent}% волны, примерно {summary.totalGrechkaPacks} пачек гречки
          </div>
        </div>

        <div className="px-5 py-5 sm:px-6">
          <div className="text-xs text-x5-muted">Получили помощь</div>
          <div className="mt-1.5 tabular-nums text-3xl font-medium tracking-tight text-x5-forest sm:text-[34px]">
            {pluralizeFamilies(summary.familiesHelped)}
          </div>
          <div className="mt-1 text-xs text-x5-muted">
            {pluralize(summary.totalPersonDays, 'человеко-день', 'человеко-дня', 'человеко-дней')}{' '}
            питания
          </div>
        </div>

        <div className="px-5 py-5 sm:px-6">
          <div className="text-xs text-x5-muted">Предотвращено выбросов CO₂</div>
          <div className="mt-1.5 tabular-nums text-3xl font-medium tracking-tight text-x5-forest sm:text-[34px]">
            {formatNum(summary.totalCo2SavedKg)} кг
          </div>
          <div className="mt-1 text-xs text-x5-muted">За счёт отказа от утилизации</div>
        </div>

        <div className="px-5 py-5 sm:px-6">
          <div className="text-xs text-x5-muted">Товарная ценность помощи</div>
          <div className="mt-1.5 tabular-nums text-3xl font-medium tracking-tight text-x5-green-deep sm:text-[34px]">
            {summary.estimatedDisposalSavingsRub.toLocaleString('ru-RU')} ₽
          </div>
          <div className="mt-1 text-xs text-x5-muted">
            Быстрее на {summary.totalSavedMinutes} мин, короче на {formatNum(summary.savedDistanceKm)} км
          </div>
        </div>
      </div>

      {/* Прогноз эффекта при пилоте и масштабировании на сеть X5 (с учётом НДС-парадокса) */}
      <div className="rounded-card border border-x5-border bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-x5-forest">
              Экономика пилота и масштаб сети X5
            </h2>
            <p className="mt-0.5 text-xs text-x5-muted">{selectedScenario.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1 rounded-lg border border-x5-border bg-x5-sage p-1">
              {PILOT_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setScaleId(sc.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    scaleId === sc.id
                      ? 'bg-x5-forest text-white'
                      : 'text-x5-muted hover:text-x5-forest'
                  }`}
                >
                  <span className="hidden sm:inline">{sc.label}</span>
                  <span className="sm:hidden">{sc.shortLabel}</span>
                </button>
              ))}
            </div>

            <div className="flex gap-1 rounded-lg border border-x5-border bg-x5-sage p-1">
              <button
                type="button"
                onClick={() => setVatExempt(false)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  !vatExempt
                    ? 'bg-white text-x5-forest shadow-sm'
                    : 'text-x5-muted hover:text-x5-forest'
                }`}
              >
                Сейчас (НДС 10%)
              </button>
              <button
                type="button"
                onClick={() => setVatExempt(true)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  vatExempt
                    ? 'bg-x5-green text-white'
                    : 'text-x5-muted hover:text-x5-forest'
                }`}
              >
                Без НДС (инициатива X5)
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-x5-border bg-[#FAFBF9] px-4 py-3.5">
            <div className="text-xs text-x5-muted">Спасённые продукты</div>
            <div className="mt-1 tabular-nums text-xl font-semibold text-x5-forest sm:text-2xl">
              {formatNum(projection.rescuedTons)} т
            </div>
            <div className="mt-0.5 tabular-nums text-[11px] text-x5-muted">
              ≈ {projection.grechkaPacks.toLocaleString('ru-RU')} пачек гречки
            </div>
          </div>

          <div className="rounded-lg border border-x5-border bg-[#FAFBF9] px-4 py-3.5">
            <div className="text-xs text-x5-muted">Товарная помощь семьям</div>
            <div className="mt-1 tabular-nums text-xl font-semibold text-x5-forest sm:text-2xl">
              {formatNum(projection.disposalSavingsMlnRub)} млн ₽
            </div>
            <div className="mt-0.5 tabular-nums text-[11px] text-x5-muted">
              {projection.personDays.toLocaleString('ru-RU')} человеко-дней ({DISPOSAL_COST_PER_KG_RUB} ₽/кг)
            </div>
          </div>

          <div
            className={`rounded-lg border px-4 py-3.5 ${
              projection.vatExempt
                ? 'border-x5-green/35 bg-[#EEF5EC]'
                : 'border-amber-300/70 bg-amber-50/60'
            }`}
          >
            <div
              className={`text-xs ${
                projection.vatExempt ? 'text-x5-green-deep' : 'text-amber-900'
              }`}
            >
              {projection.vatExempt ? 'Чистая экономия X5 (без НДС)' : 'Налоговый баланс X5 (с НДС 10%)'}
            </div>
            <div
              className={`mt-1 tabular-nums text-xl font-semibold sm:text-2xl ${
                projection.vatExempt ? 'text-x5-forest' : 'text-amber-950'
              }`}
            >
              {projection.netRetailBalanceMlnRub >= 0 ? '+' : ''}
              {formatNum(projection.netRetailBalanceMlnRub, 2)} млн ₽
            </div>
            <div className="mt-0.5 tabular-nums text-[11px] text-x5-muted">
              {projection.vatExempt
                ? `НДС 0 ₽ · экономия утилизации ${LANDFILL_DISPOSAL_PER_KG_RUB} ₽/кг`
                : `НДС ${formatNum(projection.vatBurdenMlnRub, 2)} млн ₽ vs утилизация ${formatNum(projection.landfillAvoidedMlnRub, 2)} млн ₽`}
            </div>
          </div>

          <div className="rounded-lg border border-x5-border bg-[#FAFBF9] px-4 py-3.5">
            <div className="text-xs text-x5-muted">ESG-эффект (CO₂)</div>
            <div className="mt-1 tabular-nums text-xl font-semibold text-x5-forest sm:text-2xl">
              {formatNum(projection.co2SavedTons)} т
            </div>
            <div className="mt-0.5 text-[11px] text-x5-muted">предотвращённых выбросов</div>
          </div>
        </div>

        <div className="mt-3 text-[11px] tabular-nums text-x5-caption">
          Расчёт от текущей волны: в среднем {formatNum(projection.avgKgPerStoreWave)} кг с одной
          площадки за вечер × {projection.totalWaves.toLocaleString('ru-RU')} смен. По отчёту фонда
          «Выручаем» (2025): средняя ценность помощи 136 ₽/кг; при отмене НДС на фудшеринг передача
          становится экономически выгоднее полигонной утилизации.
        </div>
      </div>

      {/* Детализация */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Сравнение маршрутов */}
          <div className="rounded-card border border-x5-border bg-white p-6">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-x5-forest">
                Эффект оптимизации маршрутов
              </h2>
              <span className="tabular-nums text-xs text-x5-muted">
                Общий пробег: {formatNum(summary.optimizedTotalDistanceKm)} км вместо{' '}
                {formatNum(summary.naiveTotalDistanceKm)} км
              </span>
            </div>

            <div className="space-y-4">
              {summary.routes.map((r) => {
                const optPct = Math.round((r.totalDurationMinutes / r.naiveDurationMinutes) * 100);
                return (
                  <div key={r.id} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-x5-forest">
                        <StoreChainMark chain={r.store.chain} />
                        {r.volunteer.name}{' '}
                        <span className="font-normal text-x5-muted">
                          · {r.store.name}, {pluralizeAddresses(r.baskets.length)}
                        </span>
                      </span>
                      <span className="tabular-nums text-x5-green-deep">
                        {r.totalDurationMinutes} мин вместо {r.naiveDurationMinutes} мин
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-x5-sage">
                      <div
                        className="h-full rounded-full bg-x5-green transition-all duration-300"
                        style={{ width: `${optPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Структура рациона */}
          <div className="rounded-card border border-x5-border bg-white p-6">
            <h2 className="mb-4 text-sm font-semibold text-x5-forest">
              Состав спасённых продуктов по категориям
            </h2>
            <div className="mb-4 flex h-2.5 w-full overflow-hidden rounded-full bg-x5-sage">
              {categoryEntries.map(([cat, kg]) => {
                const pct = summary.totalRescuedKg > 0 ? (kg / summary.totalRescuedKg) * 100 : 0;
                return (
                  <div
                    key={cat}
                    className={`${CATEGORY_COLORS[cat]} h-full transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                    title={`${CATEGORY_LABELS[cat]}: ${formatNum(kg)} кг`}
                  />
                );
              })}
            </div>
            <div className="grid grid-cols-1 gap-y-2 text-xs sm:grid-cols-2">
              {categoryEntries.map(([cat, kg]) => {
                const pct =
                  summary.totalRescuedKg > 0 ? Math.round((kg / summary.totalRescuedKg) * 100) : 0;
                return (
                  <div key={cat} className="flex items-center gap-2 text-x5-ink tabular-nums">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${CATEGORY_COLORS[cat]}`} />
                    <span className="text-x5-muted">{CATEGORY_LABELS[cat]}</span>
                    <span className="font-medium">
                      {formatNum(kg)} кг ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>

            {summary.unallocatedKg > 0 && (
              <div className="mt-5 border-t border-x5-border pt-4 text-xs text-x5-muted">
                <span className="font-semibold text-x5-forest">
                  Резерв для банка еды «Русь»: {formatNum(summary.unallocatedKg)} кг.
                </span>{' '}
                Текущие семьи обеспечены полностью, поэтому остаток переносится на следующую волну
                или передаётся партнёрской НКО без списания.
              </div>
            )}
          </div>
        </div>

        {/* Правая колонка */}
        <div className="space-y-6 lg:col-span-5">
          {/* Цифровые сертификаты */}
          <div className="overflow-hidden rounded-card border border-x5-border bg-white">
            <div className="border-b border-x5-border px-6 py-4">
              <h2 className="text-sm font-semibold text-x5-forest">
                Цифровые сертификаты «Выручаем»
              </h2>
              <p className="mt-1 text-xs text-x5-muted">
                Для семей с особыми диетами, которым не хватило подходящих позиций из фудшеринга.
              </p>
            </div>

            {summary.certificateSuggestions.length === 0 ? (
              <div className="px-6 py-4 text-xs text-x5-green-deep">
                Все семьи в текущей волне полностью обеспечены безопасными наборами.
              </div>
            ) : (
              <div className="divide-y divide-x5-border">
                {summary.certificateSuggestions.map((cert) => {
                  const issued = issuedCertFamilyIds.has(cert.family.id);
                  return (
                    <div key={cert.family.id} className="px-6 py-4 text-xs">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-x5-forest">{cert.family.label}</span>
                        <span className="tabular-nums font-semibold text-x5-lilac">
                          {cert.recommendedAmountRub.toLocaleString('ru-RU')} ₽
                        </span>
                      </div>
                      <p className="mt-1 text-x5-muted">{cert.reason}</p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        {onOpenInCalculator ? (
                          <button
                            type="button"
                            onClick={() => onOpenInCalculator(cert)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-x5-green-deep transition hover:text-x5-forest"
                          >
                            Собрать в Корзине доброты
                            <IconArrowRight className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <span className="text-xs text-x5-caption">
                            {cert.validChains.join(' и ')}
                          </span>
                        )}
                        {issued ? (
                          <span className="inline-flex items-center gap-1 font-medium text-x5-green-deep">
                            <IconCheck className="h-3.5 w-3.5" />
                            Выписан
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onIssueCertificate(cert.family.id)}
                            className="rounded-lg bg-x5-green px-3 py-1.5 text-xs font-medium text-white transition hover:bg-x5-green-deep"
                          >
                            Выписать сертификат
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Баллы X5 Клуба и журнал контроля — фирменная карточка X5 Клуба */}
          <div className="space-y-4">
            <div className="x5-botanical-dark rounded-tl-[24px] rounded-br-[24px] rounded-tr-[10px] rounded-bl-[10px] p-6 text-white shadow-x5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Программа «X5 Клуб»</span>
                <span className="text-x5-lime">Мотивация волонтёров</span>
              </div>
              <div className="mt-3 tabular-nums text-2xl font-medium text-white">
                {pluralizePoints(summary.totalX5PointsIssued)}
              </div>
              <div className="mt-1 text-xs text-white/70">
                Начислено за {pluralizeRoutes(summary.routes.length)} текущей волны
              </div>
              {donatedPointsTotal > 0 && (
                <div className="mt-4 flex items-center gap-2 border-t border-white/15 pt-3 text-xs text-x5-lime">
                  <IconHeart className="h-3.5 w-3.5 fill-x5-lime text-x5-lime" />
                  <span>
                    Переведено волонтёрами в фонд: {pluralizePoints(donatedPointsTotal)} (≈{' '}
                    {donatedRub} ₽ на сертификаты)
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-card border border-x5-border bg-white px-6 py-5">
              <div className="text-xs font-semibold text-x5-forest">
                Не допущено по правилам безопасности ({summary.rejectedItems.length})
              </div>
              {summary.rejectedItems.length === 0 ? (
                <p className="mt-1.5 text-xs text-x5-muted">
                  Все позиции в текущей волне соответствуют регламенту фудшеринга X5.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-x5-border border-t border-x5-border">
                  {summary.rejectedItems.map((item) => (
                    <li key={item.id} className="py-2.5 text-xs text-x5-red">
                      <span className="font-semibold">{item.name}:</span> {item.rejectedReason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
