import { useEffect, useMemo, useState } from 'react';
import {
  IconArrowRight,
  IconBell,
  IconChevronRight,
  IconClose,
  IconCold,
  IconPulse,
  IconReset,
  IconSliders,
} from './components/X5Icons';
import {
  DEFAULT_DISPATCH_WEIGHTS,
  DEMO_INVOICE_PRESETS,
  formatNum,
  HOUSEHOLD_LABELS,
  INITIAL_BATCH_ITEMS,
  INITIAL_FAMILIES,
  INITIAL_STORES,
  INITIAL_VOLUNTEERS,
  pluralize,
  pluralizeAddresses,
  pluralizeFamilies,
  pluralizePoints,
  RUSH_HOUR_EXTRA_ITEMS,
  TRANSPORT_LABELS,
} from './data/mockData';
import { DigitalCertificateSuggestion, DispatchWeights, FoodBatchItem } from './types';
import { runFoodsharingDispatch } from './algorithms/routing';
import { parseInvoiceText } from './services/aiParser';
import { MapView } from './components/MapView';
import { StorePanel } from './components/StorePanel';
import { VolunteerPanel } from './components/VolunteerPanel';
import { ImpactDashboard } from './components/ImpactDashboard';
import { CalculatorPrefill, KindnessCalculator } from './components/KindnessCalculator';
import { StoreChainMark, X5LeafMark } from './components/X5Badges';

type Tab = 'dispatcher' | 'store' | 'volunteer' | 'analytics' | 'calculator';

const VALID_TABS: Tab[] = ['dispatcher', 'store', 'volunteer', 'analytics', 'calculator'];

function readInitialUrlState(): { tab: Tab; runDemo: boolean } {
  if (typeof window === 'undefined') return { tab: 'dispatcher', runDemo: false };
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get('tab');
  const runDemo = params.get('run') === 'demo';
  if (runDemo) return { tab: 'store', runDemo: true };
  if (rawTab === 'calc') return { tab: 'calculator', runDemo: false };
  if (rawTab && VALID_TABS.includes(rawTab as Tab)) {
    return { tab: rawTab as Tab, runDemo: false };
  }
  return { tab: 'dispatcher', runDemo: false };
}

const DEMO_STEPS = [
  {
    step: 'Шаг 1 из 4',
    title: 'Приёмка партии и проверка по правилам X5',
    description:
      'Сотрудник «Пятёрочки» на Ленина передаёт вечерние остатки. Система автоматически отсеивает сырую курицу и молоко без термозоны.',
    cta: 'Добавить партию и построить маршруты',
  },
  {
    step: 'Шаг 2 из 4',
    title: 'Карта доставок и сравнение с ручным разбором',
    description:
      'Переключите режим сверху карты, чтобы сравнить ручное распределение из чата с оптимизированными маршрутами.',
    cta: 'Открыть маршрутный лист волонтёра',
  },
  {
    step: 'Шаг 3 из 4',
    title: 'Маршрутный лист, электронный акт и Чек добра',
    description:
      'Волонтёр сверяет качество при выдаче, скачивает акт передачи, получает Чек добра и может перевести баллы X5 Клуба в фонд.',
    cta: 'Перейти к итогам фонда',
  },
  {
    step: 'Шаг 4 из 4',
    title: 'Отчётность фонда «Выручаем» и цифровые сертификаты',
    description:
      'Спасённые килограммы, снижение выбросов, электронные сертификаты для семей с особыми диетами и выгрузка отчёта в Excel.',
    cta: 'Завершить обзор',
  },
];

function initials(fullName: string): string {
  return fullName
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();
}

export default function App() {
  const initialUrl = useMemo(() => readInitialUrlState(), []);
  const [activeTab, setActiveTab] = useState<Tab>(initialUrl.tab);
  const [items, setItems] = useState<FoodBatchItem[]>(INITIAL_BATCH_ITEMS);
  const [weights, setWeights] = useState<DispatchWeights>(DEFAULT_DISPATCH_WEIGHTS);
  const [showSliders, setShowSliders] = useState(false);
  const [routeMode, setRouteMode] = useState<'ai' | 'naive'>('ai');
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [completedRouteIds, setCompletedRouteIds] = useState<Set<string>>(new Set());
  const [donatedRouteIds, setDonatedRouteIds] = useState<Set<string>>(new Set());
  const [issuedCertFamilyIds, setIssuedCertFamilyIds] = useState<Set<string>>(new Set());
  const [rushHourActive, setRushHourActive] = useState(false);
  const [demoStep, setDemoStep] = useState<number | null>(initialUrl.runDemo ? 0 : null);
  const [pushToast, setPushToast] = useState<string | null>(null);
  const [calculatorPrefill, setCalculatorPrefill] = useState<CalculatorPrefill | null>(null);
  const [legalModal, setLegalModal] = useState<'privacy' | 'rules' | null>(null);

  // Синхронизируем активную вкладку в URL (?tab=...) для прямых ссылок из Хабра и README
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (activeTab === 'dispatcher' && demoStep === null) {
      url.searchParams.delete('tab');
      url.searchParams.delete('run');
    } else {
      url.searchParams.set('tab', activeTab);
      if (demoStep === null) url.searchParams.delete('run');
    }
    window.history.replaceState({}, '', url.toString());
  }, [activeTab, demoStep]);

  const summary = useMemo(
    () =>
      runFoodsharingDispatch(
        items,
        INITIAL_STORES,
        INITIAL_FAMILIES,
        INITIAL_VOLUNTEERS,
        weights
      ),
    [items, weights]
  );

  const inspectedRoute = useMemo(
    () => summary.routes.find((r) => r.id === selectedRouteId) ?? summary.routes[0] ?? null,
    [summary.routes, selectedRouteId]
  );

  const donatedPointsTotal = useMemo(
    () =>
      summary.routes
        .filter((r) => donatedRouteIds.has(r.id))
        .reduce((acc, r) => acc + r.x5ClubPointsReward, 0),
    [summary.routes, donatedRouteIds]
  );

  const handleAddItems = (newItems: FoodBatchItem[]) => {
    setItems((prev) => [...newItems, ...prev]);
    setSelectedRouteId(null);
    setActiveTab('dispatcher');
    const urgent = newItems.find((i) => !i.rejectedReason && i.ttlHours < 4);
    if (urgent) {
      const store = INITIAL_STORES.find((s) => s.id === urgent.storeId);
      setPushToast(
        `Срочная партия в ${store?.name ?? 'магазине'}: «${urgent.name}», срок до ${formatNum(urgent.ttlHours)} ч. Уведомление отправлено ближайшему волонтёру.`
      );
    }
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleCompleteRoute = (routeId: string) => {
    setCompletedRouteIds((prev) => new Set(prev).add(routeId));
  };

  const handleDonatePoints = (routeId: string) => {
    setDonatedRouteIds((prev) => new Set(prev).add(routeId));
  };

  const handleIssueCertificate = (familyId: string) => {
    setIssuedCertFamilyIds((prev) => new Set(prev).add(familyId));
  };

  const handleOpenCertInCalculator = (cert: DigitalCertificateSuggestion) => {
    setCalculatorPrefill({
      budgetRub: cert.recommendedAmountRub,
      familyMembers: cert.family.membersCount,
      restrictions: cert.family.restrictions,
      noStove: Boolean(cert.family.householdConstraints?.includes('no_stove')),
      familyLabel: cert.family.label,
    });
    setActiveTab('calculator');
  };

  const handleToggleRushHour = () => {
    if (rushHourActive) {
      setItems((prev) => prev.filter((i) => !i.id.startsWith('rush-')));
      setRushHourActive(false);
      setPushToast(null);
    } else {
      setItems((prev) => [...RUSH_HOUR_EXTRA_ITEMS, ...prev]);
      setRushHourActive(true);
      setPushToast(
        'Вечерняя волна загружена: партия из «Пятёрочки» на Ленина распределена на два рейса, сырая курица отклонена по правилам безопасности.'
      );
    }
    setSelectedRouteId(null);
  };

  const handleResetAll = () => {
    setItems(INITIAL_BATCH_ITEMS);
    setWeights(DEFAULT_DISPATCH_WEIGHTS);
    setRouteMode('ai');
    setSelectedRouteId(null);
    setCompletedRouteIds(new Set());
    setDonatedRouteIds(new Set());
    setIssuedCertFamilyIds(new Set());
    setRushHourActive(false);
    setDemoStep(null);
    setPushToast(null);
  };

  const startGuidedDemo = () => {
    setDemoStep(0);
    setActiveTab('store');
  };

  const advanceDemo = () => {
    if (demoStep === null) return;

    if (demoStep === 0) {
      const preset = DEMO_INVOICE_PRESETS[0];
      const store = INITIAL_STORES.find((s) => s.id === preset.storeId);
      const parsed = parseInvoiceText(preset.text, preset.storeId, store);
      setItems((prev) => [...parsed, ...prev]);
      setRouteMode('ai');
      setSelectedRouteId(null);
      setActiveTab('dispatcher');
      setDemoStep(1);
      setPushToast(
        'Партия из «Пятёрочки» на Ленина принята. Сырая курица и молоко без термозоны не допущены по правилам X5.'
      );
    } else if (demoStep === 1) {
      const firstRoute = summary.routes[0];
      if (firstRoute) {
        setCompletedRouteIds((prev) => new Set(prev).add(firstRoute.id));
      }
      setActiveTab('volunteer');
      setDemoStep(2);
    } else if (demoStep === 2) {
      setActiveTab('analytics');
      setDemoStep(3);
    } else {
      setDemoStep(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F5] text-x5-ink print:bg-white">
      {/* Верхняя строка экосистемы X5 */}
      <div className="border-b border-x5-border bg-x5-forest text-[11px] text-white/75 print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="font-medium text-white">Экосистема X5</span>
            <span className="text-white/25">·</span>
            <span>Пятёрочка</span>
            <span>Перекрёсток</span>
            <span>Чижик</span>
            <span className="hidden sm:inline">Дарксторы X5</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-x5-lime">X5 Клуб × Фонд «Выручаем»</span>
            <span className="hidden text-white/25 sm:inline">·</span>
            <span className="hidden tabular-nums sm:inline">
              Активных площадок: {new Set(summary.routes.map((r) => r.store.id)).size} из{' '}
              {INITIAL_STORES.length}
            </span>
          </div>
        </div>
      </div>

      {/* Чистая плотная шапка в стиле X5 (без жидкого стекла и бегущих стрелок) */}
      <header className="sticky top-0 z-50 border-b border-x5-border bg-white print:hidden">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 md:h-16 md:gap-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <X5LeafMark />
            <span className="text-[17px] font-semibold tracking-tight text-x5-forest">
              Выручаем<span className="text-x5-green">.AI</span>
            </span>
            <span className="hidden border-l border-x5-border pl-2.5 text-xs text-x5-caption lg:inline-block">
              Фудшеринг X5 и фонда «Выручаем»
            </span>
          </div>

          <nav
            className="hidden items-center gap-5 md:flex lg:gap-6"
            aria-label="Разделы сервиса"
          >
            {[
              { id: 'dispatcher', label: 'Диспетчер' },
              { id: 'store', label: 'Магазин' },
              { id: 'volunteer', label: 'Волонтёр' },
              { id: 'calculator', label: 'Корзина доброты' },
              { id: 'analytics', label: 'Фонд и итоги' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as Tab)}
                  className={`relative whitespace-nowrap py-5 text-sm transition-colors focus:outline-none ${
                    isActive
                      ? 'font-semibold text-x5-forest'
                      : 'font-normal text-x5-muted hover:text-x5-forest'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-x5-green" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={startGuidedDemo}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-x5-green px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-x5-green-deep"
          >
            <span>Обзор сервиса</span>
            <IconArrowRight className="h-3.5 w-3.5 text-white" />
          </button>
        </div>

        {/* Мобильная полоса разделов (< 768px) */}
        <nav
          className="no-scrollbar flex items-center justify-between gap-2 overflow-x-auto border-t border-x5-border/70 px-3 sm:justify-start sm:gap-5 sm:px-6 md:hidden"
          aria-label="Разделы сервиса (мобильная навигация)"
        >
          {[
            { id: 'dispatcher', label: 'Диспетчер', short: 'Диспетчер' },
            { id: 'store', label: 'Магазин', short: 'Магазин' },
            { id: 'volunteer', label: 'Волонтёр', short: 'Волонтёр' },
            { id: 'calculator', label: 'Корзина доброты', short: 'Корзина' },
            { id: 'analytics', label: 'Фонд и итоги', short: 'Итоги' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as Tab)}
                className={`relative shrink-0 whitespace-nowrap py-2.5 text-xs transition-colors focus:outline-none ${
                  isActive
                    ? 'font-semibold text-x5-forest'
                    : 'font-normal text-x5-muted hover:text-x5-forest'
                }`}
              >
                <span className="sm:hidden">{tab.short}</span>
                <span className="hidden sm:inline">{tab.label}</span>
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-x5-green" />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Пошаговый обзор */}
      {demoStep !== null && (
        <div className="x5-botanical-dark border-b border-x5-forest text-white print:hidden">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-x5-lime">
                {DEMO_STEPS[demoStep].step}
              </div>
              <div className="mt-0.5 text-sm font-medium text-white">
                {DEMO_STEPS[demoStep].title}
              </div>
              <p className="mt-0.5 text-xs text-white/75">{DEMO_STEPS[demoStep].description}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={advanceDemo}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-medium text-x5-forest transition hover:bg-x5-mint"
              >
                <span>{DEMO_STEPS[demoStep].cta}</span>
                <IconArrowRight className="h-3.5 w-3.5 text-x5-green" />
              </button>
              <button
                type="button"
                onClick={() => setDemoStep(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
                title="Закрыть обзор"
              >
                <IconClose className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Основная рабочая область */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 print:max-w-none print:p-0">
        {pushToast && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-x5-green/35 bg-white px-4 py-3 text-xs text-x5-forest print:hidden">
            <div className="flex items-center gap-2.5">
              <IconBell className="h-4 w-4 shrink-0 text-x5-green" />
              <span>{pushToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setPushToast(null)}
              className="rounded-md p-1 text-x5-muted transition hover:bg-x5-sage hover:text-x5-forest"
              aria-label="Закрыть уведомление"
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {activeTab === 'dispatcher' && (
          <div className="space-y-5">
            {/* Заголовок экрана */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-medium tracking-tight text-x5-forest sm:text-[30px] sm:leading-[1.15]">
                  Распределение продуктов и маршруты
                </h1>
                <p className="mt-1 text-sm text-x5-muted">
                  Центральный округ Москвы, текущая вечерняя волна
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleRushHour}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                    rushHourActive
                      ? 'bg-x5-forest text-x5-lime'
                      : 'border border-x5-border bg-white text-x5-charcoal hover:border-x5-forest'
                  }`}
                >
                  <IconPulse className="h-3.5 w-3.5" />
                  {rushHourActive ? 'Вечерний пик включён' : 'Смоделировать вечерний пик'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowSliders((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                    showSliders
                      ? 'border-x5-forest bg-[#EEF5EC] text-x5-forest'
                      : 'border-x5-border bg-white text-x5-charcoal hover:border-x5-forest'
                  }`}
                >
                  <IconSliders className="h-3.5 w-3.5" />
                  Приоритеты
                </button>

                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-x5-border bg-white text-x5-muted transition hover:border-x5-forest hover:text-x5-forest"
                  title="Сбросить к исходным данным"
                >
                  <IconReset className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Контрастная единая полоса показателей */}
            <div className="grid grid-cols-2 divide-y divide-x5-border overflow-hidden rounded-card border border-x5-border bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="bg-x5-forest px-4 py-4 text-white sm:px-6">
                <div className="text-xs text-white/70">Спасено в этой волне</div>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
                  <span className="whitespace-nowrap text-2xl font-medium tracking-tight text-white sm:text-[28px]">
                    {formatNum(summary.totalRescuedKg)} кг
                  </span>
                  <span className="text-xs font-medium text-x5-lime">
                    {summary.rescueRatePercent}%
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-white/70">
                  Примерно {summary.totalGrechkaPacks} пачек гречки
                </div>
              </div>

              <div className="px-4 py-4 sm:px-6">
                <div className="text-xs text-x5-muted">Получат помощь</div>
                <div className="mt-1 whitespace-nowrap tabular-nums text-2xl font-medium tracking-tight text-x5-forest sm:text-[28px]">
                  {pluralizeFamilies(summary.familiesHelped)}
                </div>
                <div className="mt-0.5 text-xs text-x5-muted">
                  {pluralize(summary.totalPersonDays, 'человеко-день', 'человеко-дня', 'человеко-дней')}{' '}
                  питания
                </div>
              </div>

              <div className="px-4 py-4 sm:px-6">
                <div className="text-xs text-x5-muted">Экономия в пути</div>
                <div className="mt-1 whitespace-nowrap tabular-nums text-2xl font-medium tracking-tight text-x5-green-deep sm:text-[28px]">
                  {summary.totalSavedMinutes} мин
                </div>
                <div className="mt-0.5 text-xs text-x5-muted">
                  Короче на {formatNum(summary.savedDistanceKm)} км
                </div>
              </div>

              <div className="px-4 py-4 sm:px-6">
                <div className="text-xs text-x5-muted">В резерв банка еды «Русь»</div>
                <div className="mt-1 whitespace-nowrap tabular-nums text-2xl font-medium tracking-tight text-x5-forest sm:text-[28px]">
                  {formatNum(summary.unallocatedKg)} кг
                </div>
                <div className="mt-0.5 text-xs text-x5-muted">
                  {summary.unallocatedKg > 0 ? 'Переходит на следующую волну' : 'Всё в доставке'}
                </div>
              </div>
            </div>

            {/* Настройка приоритетов */}
            {showSliders && (
              <div className="grid grid-cols-1 gap-6 rounded-card border border-x5-border bg-white px-6 py-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <div className="flex justify-between text-xs text-x5-ink">
                    <span>Срочность по сроку годности</span>
                    <span className="tabular-nums font-medium text-x5-forest">
                      {formatNum(weights.urgency)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={5}
                    step={0.1}
                    value={weights.urgency}
                    onChange={(e) =>
                      setWeights((w) => ({ ...w, urgency: parseFloat(e.target.value) }))
                    }
                    className="x5-range mt-2.5 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-x5-ink">
                    <span>Очерёдность семей</span>
                    <span className="tabular-nums font-medium text-x5-forest">
                      {formatNum(weights.fairness)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={5}
                    step={0.1}
                    value={weights.fairness}
                    onChange={(e) =>
                      setWeights((w) => ({ ...w, fairness: parseFloat(e.target.value) }))
                    }
                    className="x5-range mt-2.5 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-x5-ink">
                    <span>Разнообразие набора</span>
                    <span className="tabular-nums font-medium text-x5-forest">
                      {formatNum(weights.diversity)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={4}
                    step={0.1}
                    value={weights.diversity}
                    onChange={(e) =>
                      setWeights((w) => ({ ...w, diversity: parseFloat(e.target.value) }))
                    }
                    className="x5-range mt-2.5 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-x5-ink">
                    <span>Близость к магазину</span>
                    <span className="tabular-nums font-medium text-x5-forest">
                      {formatNum(weights.distance, 2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={1.2}
                    step={0.05}
                    value={weights.distance}
                    onChange={(e) =>
                      setWeights((w) => ({ ...w, distance: parseFloat(e.target.value) }))
                    }
                    className="x5-range mt-2.5 w-full"
                  />
                </div>
              </div>
            )}

            {/* Карта и панель рейсов */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="h-[530px] lg:col-span-7">
                <MapView
                  stores={INITIAL_STORES}
                  items={items}
                  families={INITIAL_FAMILIES}
                  volunteers={INITIAL_VOLUNTEERS}
                  routes={summary.routes.map((r) => ({
                    ...r,
                    completed: completedRouteIds.has(r.id),
                  }))}
                  selectedRouteId={selectedRouteId}
                  onSelectRoute={(id) =>
                    setSelectedRouteId((prev) => (prev === id ? null : id))
                  }
                  routeMode={routeMode}
                  onChangeRouteMode={setRouteMode}
                />
              </div>

              <div className="flex h-[530px] flex-col overflow-hidden rounded-card border border-x5-border bg-white lg:col-span-5">
                <div className="flex items-center justify-between border-b border-x5-border px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-x5-forest">
                    Рейсы волонтёров ({summary.routes.length})
                  </h2>
                  {selectedRouteId ? (
                    <button
                      type="button"
                      onClick={() => setSelectedRouteId(null)}
                      className="text-xs font-medium text-x5-green hover:text-x5-green-deep"
                    >
                      Показать все
                    </button>
                  ) : (
                    <span className="text-xs text-x5-caption">Выберите рейс для деталей</span>
                  )}
                </div>

                <div className="divide-y divide-x5-border border-b border-x5-border">
                  {summary.routes.map((route) => {
                    const isActive = inspectedRoute?.id === route.id;
                    const isPinnedOnMap = selectedRouteId === route.id;
                    return (
                      <button
                        key={route.id}
                        type="button"
                        onClick={() =>
                          setSelectedRouteId((prev) => (prev === route.id ? null : route.id))
                        }
                        className={`flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors ${
                          isPinnedOnMap
                            ? 'bg-[#EEF5EC] ring-1 ring-inset ring-x5-green/35'
                            : isActive
                              ? 'bg-[#F6F9F5]'
                              : 'bg-white hover:bg-[#FAFBF9]'
                        }`}
                      >
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold transition-colors ${
                            isActive
                              ? 'bg-x5-forest text-x5-lime'
                              : 'bg-[#EFF3EE] text-x5-forest'
                          }`}
                        >
                          {initials(route.volunteer.name)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-semibold text-x5-forest">
                              {route.volunteer.name}
                            </span>
                            {route.splitTotal && route.splitTotal > 1 && (
                              <span className="text-xs font-medium text-x5-green-deep">
                                волна {route.splitIndex} из {route.splitTotal}
                              </span>
                            )}
                            {route.requiresColdChain && (
                              <span
                                className="inline-flex items-center gap-1 text-xs text-x5-lilac"
                                title="С термокоробом"
                              >
                                <IconCold className="h-3 w-3" />
                                термокороб
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-x5-muted tabular-nums">
                            <StoreChainMark chain={route.store.chain} />
                            <span className="truncate">
                              {route.store.name}, {pluralizeAddresses(route.baskets.length)},{' '}
                              {formatNum(route.totalWeightKg)} кг
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 text-right tabular-nums">
                          <div>
                            <div className="text-xs font-medium text-x5-forest">
                              {route.totalDurationMinutes} мин
                            </div>
                            <div
                              className={`text-[11px] ${
                                route.minTtlHours < 4 ? 'font-medium text-x5-red' : 'text-x5-muted'
                              }`}
                            >
                              срок до {formatNum(route.minTtlHours)} ч
                            </div>
                          </div>
                          <IconChevronRight
                            className={`h-4 w-4 ${isActive ? 'text-x5-forest' : 'text-x5-caption'}`}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {inspectedRoute && (
                  <div className="flex-1 overflow-y-auto px-5 py-4">
                    <div className="mb-3 flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-x5-ink">
                        Адреса в рейсе: {inspectedRoute.volunteer.name} (
                        {TRANSPORT_LABELS[inspectedRoute.volunteer.transport].toLowerCase()})
                      </span>
                      <span className="shrink-0 tabular-nums font-medium text-x5-green-deep">
                        +{pluralizePoints(inspectedRoute.x5ClubPointsReward)}
                      </span>
                    </div>

                    <div className="divide-y divide-x5-border">
                      {inspectedRoute.baskets.map((basket, bIdx) => (
                        <div key={basket.id} className="py-3.5 first:pt-0 last:pb-0">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-semibold text-x5-forest">
                              {bIdx + 1}. {basket.family.label}
                            </span>
                            <span className="shrink-0 tabular-nums font-medium text-x5-forest">
                              {formatNum(basket.totalWeightKg)} кг
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-x5-muted">
                            <span>
                              {pluralize(
                                basket.family.membersCount,
                                'человек',
                                'человека',
                                'человек'
                              )}
                            </span>
                            <span>·</span>
                            <span>на {formatNum(basket.daysCovered)} дн.</span>
                            {basket.family.restrictions.length > 0 && (
                              <span className="rounded bg-[#F5F0FA] px-1.5 py-0.5 text-x5-lilac">
                                {basket.family.restrictionNotes}
                              </span>
                            )}
                            {(basket.family.householdConstraints ?? []).map((hc) => (
                              <span
                                key={hc}
                                className="rounded border border-x5-border bg-[#F8FAF7] px-1.5 py-0.5 text-x5-ink"
                              >
                                {HOUSEHOLD_LABELS[hc]}
                              </span>
                            ))}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {basket.items.map((a) => (
                              <span
                                key={a.item.id}
                                className="rounded-md bg-[#F3F6F2] px-2 py-0.5 text-[11px] text-x5-forest"
                              >
                                {a.item.name} · {a.allocatedUnits} {a.item.unit}
                              </span>
                            ))}
                          </div>
                          <div className="mt-2 text-[11px] text-x5-muted">
                            <span className="font-medium text-x5-green-deep">Ясный рецепт:</span>{' '}
                            {basket.clearRecipe.title} ({basket.clearRecipe.prepMinutes} мин)
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'store' && (
          <StorePanel
            key={demoStep === 0 ? 'demo-store' : 'store'}
            stores={INITIAL_STORES}
            items={items}
            onAddItems={handleAddItems}
            onRemoveItem={handleRemoveItem}
            initialPreviewPresetIdx={demoStep === 0 ? 0 : null}
          />
        )}

        {activeTab === 'volunteer' && (
          <VolunteerPanel
            routes={summary.routes}
            completedRouteIds={completedRouteIds}
            donatedRouteIds={donatedRouteIds}
            onCompleteRoute={handleCompleteRoute}
            onDonatePoints={handleDonatePoints}
            forceShowReceipt={demoStep === 2}
          />
        )}

        {activeTab === 'calculator' && <KindnessCalculator prefill={calculatorPrefill} />}

        {activeTab === 'analytics' && (
          <ImpactDashboard
            summary={summary}
            donatedPointsTotal={donatedPointsTotal}
            issuedCertFamilyIds={issuedCertFamilyIds}
            onIssueCertificate={handleIssueCertificate}
            onOpenInCalculator={handleOpenCertInCalculator}
          />
        )}
      </main>

      {/* Лаконичный футер с политикой данных и регламентом X5 */}
      <footer className="mt-12 border-t border-x5-border bg-x5-forest text-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-white/75">
            <X5LeafMark />
            <span className="font-medium text-white">Выручаем.AI</span>
            <span className="text-white/30">·</span>
            <span>Координация фудшеринга X5, «X5 Клуба» и фонда «Выручаем»</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="text-white/75 underline decoration-white/30 underline-offset-4 transition hover:text-white"
            >
              Политика данных (без ПДн)
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('rules')}
              className="text-white/75 underline decoration-white/30 underline-offset-4 transition hover:text-white"
            >
              Регламент и условия
            </button>
            <span className="text-x5-lime">Вайбкодинг добрых дел · 2026</span>
          </div>
        </div>
      </footer>

      {/* Модальное окно политики данных и регламента фудшеринга X5 */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-x5-forest/50 p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-card border border-x5-border bg-white p-6 text-sm text-x5-ink shadow-x5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-x5-border pb-3">
              <div>
                <div className="text-xs font-medium text-x5-green-deep">Выручаем.AI · X5</div>
                <h2 className="mt-0.5 text-base font-semibold text-x5-forest">
                  {legalModal === 'privacy'
                    ? 'Политика обработки данных (без ПДн)'
                    : 'Регламент фудшеринга и условия пилота'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg p-1.5 text-x5-muted transition hover:bg-x5-sage hover:text-x5-forest"
                aria-label="Закрыть окно"
              >
                <IconClose className="h-4 w-4" />
              </button>
            </div>

            {legalModal === 'privacy' ? (
              <div className="mt-4 space-y-2.5 text-xs leading-relaxed text-x5-muted">
                <p>
                  <strong className="text-x5-forest">Локальная обработка в браузере.</strong> Все
                  накладные, выгрузки CSV (1С / SAP), расчёты корзин и отчёты обрабатываются на
                  устройстве пользователя без передачи на сторонние серверы.
                </p>
                <p>
                  <strong className="text-x5-forest">Обезличивание получателей.</strong> Профили
                  подопечных фонда хранят только район, состав семьи, пищевые аллергии и бытовые
                  ограничения. ФИО, телефоны и номера квартир в прототипе не используются.
                </p>
                <p>
                  <strong className="text-x5-forest">Внешние запросы.</strong> При отображении
                  улиц выполняется обезличенный запрос координат в публичный OSRM. Подключение LLM
                  API остаётся строго опциональным по ключу пользователя.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-xs leading-relaxed text-x5-muted">
                <p>
                  <strong className="text-x5-forest">Контроль пищевой безопасности X5.</strong>{' '}
                  Система детерминированно блокирует просрочку (срок ≤ 0 ч), сырое мясо и рыбу,
                  алкоголь, детское питание, повреждённую упаковку и молочную продукцию из розницы
                  без термозоны.
                </p>
                <p>
                  <strong className="text-x5-forest">Холодовая цепь и акты.</strong> Молочные
                  позиции из дарксторов и «Перекрёстка» назначаются только волонтёрам с
                  термокоробом и фиксируются в Акте приёма-передачи (АПП).
                </p>
                <p>
                  <strong className="text-x5-forest">Статус прототипа.</strong> Веб-сервис
                  подготовлен для конкурса X5 Tech × «X5 Клуб» × фонд «Выручаем» и распространяется
                  под открытой лицензией MIT.
                </p>
              </div>
            )}

            <div className="mt-5 flex justify-end border-t border-x5-border pt-3">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg bg-x5-forest px-4 py-2 text-xs font-medium text-white transition hover:bg-x5-green-deep"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
