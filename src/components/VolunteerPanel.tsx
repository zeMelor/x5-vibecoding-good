import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Heart,
  Printer,
  Receipt,
  Snowflake,
} from 'lucide-react';
import { VolunteerRoute } from '../types';
import {
  formatNum,
  HOUSEHOLD_LABELS,
  pluralize,
  pluralizeAddresses,
  pluralizeFamilies,
  pluralizePoints,
  TRANSPORT_LABELS,
} from '../data/mockData';
import { buildRouteA4Model, formatUnitRu } from '../utils/printFormatters';
import { StoreChainMark, X5LeafMark } from './X5Badges';

interface VolunteerPanelProps {
  routes: VolunteerRoute[];
  completedRouteIds: Set<string>;
  donatedRouteIds: Set<string>;
  onCompleteRoute: (routeId: string) => void;
  onDonatePoints: (routeId: string) => void;
  forceShowReceipt?: boolean;
}

function initials(fullName: string): string {
  return fullName
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();
}

const formatUnit = formatUnitRu;

function downloadHandoverAct(route: VolunteerRoute) {
  const dateStr = new Date().toLocaleString('ru-RU');
  const lines = [
    '====================================================================',
    '        ЭЛЕКТРОННЫЙ АКТ ПРИЁМА-ПЕРЕДАЧИ ПРОДУКЦИИ (ФУДШЕРИНГ X5)    ',
    '====================================================================',
    `Номер документа: АПП-${route.store.id.toUpperCase()}-${new Date().getFullYear()}`,
    `Дата и время:    ${dateStr}`,
    `Передающая сторона: ${route.store.name} (${route.store.address})`,
    `Принимающая сторона: ${route.volunteer.name} (${route.volunteer.organization})`,
    `Холодовая цепь / термокороб: ${route.requiresColdChain ? 'ТРЕБУЕТСЯ — ПОДТВЕРЖДЕНО' : 'Не требуется (сухой/свежий ассортимент)'}`,
    '--------------------------------------------------------------------',
    'СОСТАВ ПЕРЕДАВАЕМОЙ ПАРТИИ:',
    ...route.baskets.flatMap((b, i) => [
      `  ${i + 1}. Получатель: ${b.family.label} (${formatNum(b.totalWeightKg)} кг)`,
      ...b.items.map(
        (a) =>
          `     - ${a.item.name}: ${formatUnit(a.allocatedUnits, a.item.unit)} (${formatNum(a.allocatedWeightKg)} кг, срок до ${formatNum(a.item.ttlHours)} ч)`
      ),
    ]),
    '--------------------------------------------------------------------',
    `ИТОГО ПЕРЕДАНО: ${formatNum(route.totalWeightKg)} кг (${pluralizeFamilies(route.baskets.length)})`,
    'КОНТРОЛЬ КАЧЕСТВА ПРИ ПРИЁМКЕ:',
    '  [x] Остаточные сроки годности сверены',
    '  [x] Целостность упаковки проверена',
    '  [x] Запрещённые категории отсутствуют',
    '====================================================================',
    'Сформировано в системе Выручаем.AI (X5 и фонд «Выручаем»)',
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `akt-peredachi-${route.store.id}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadReceiptPng(route: VolunteerRoute) {
  const width = 560;
  const height = 680;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(2, 2);
  ctx.fillStyle = '#F4F6F3';
  ctx.fillRect(0, 0, width, height);

  const padX = 36;
  const padY = 28;
  const cardW = width - padX * 2;
  const cardH = height - padY * 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E5E9E3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(padX, padY, cardW, cardH, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#042E09';
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('X5 КЛУБ × ФОНД «ВЫРУЧАЕМ»', width / 2, padY + 52);

  ctx.fillStyle = '#5FAF2D';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('ЧЕК ДОБРА · ВЫРУЧАЕМ.AI', width / 2, padY + 78);

  ctx.fillStyle = '#616860';
  ctx.font = '12px monospace';
  ctx.fillText(
    `ДОСТАВКА ЗАВЕРШЕНА · ${new Date().toLocaleDateString('ru-RU')}`,
    width / 2,
    padY + 102
  );

  const drawDashedLine = (y: number) => {
    ctx.strokeStyle = '#E5E9E3';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(padX + 24, y);
    ctx.lineTo(width - padX - 24, y);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  drawDashedLine(padY + 122);

  const rows: [string, string][] = [
    ['ВОЛОНТЁР', route.volunteer.name.toUpperCase()],
    ['МАГАЗИН', route.store.name.toUpperCase()],
    ['СПАСЕНО ПРОДУКТОВ', `${formatNum(route.totalWeightKg)} КГ`],
    ['В ПАЧКАХ ГРЕЧКИ', `${route.grechkaEquivalentPacks} ПАЧ. (800 Г)`],
    ['ПОЛУЧИЛИ ПОМОЩЬ', pluralizeFamilies(route.baskets.length, true)],
    ['СНИЖЕНИЕ CO2', `${formatNum(route.co2SavedKg)} КГ`],
    ['ЭКОНОМИЯ В ПУТИ', `${route.savedMinutes} МИН (${formatNum(route.savedDistanceKm)} КМ)`],
  ];

  let y = padY + 162;
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#616860';
    ctx.font = '12px monospace';
    ctx.fillText(label, padX + 28, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#042E09';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(value, width - padX - 28, y);
    y += 38;
  }

  drawDashedLine(y - 6);

  ctx.fillStyle = '#F3FDF0';
  ctx.beginPath();
  ctx.roundRect(padX + 24, y + 14, cardW - 48, 56, 12);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#042E09';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('НАЧИСЛЕНО X5 КЛУБ:', padX + 40, y + 48);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#3A8918';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(`+${route.x5ClubPointsReward} БАЛЛОВ`, width - padX - 40, y + 49);

  const barTop = y + 92;
  let bx = padX + 68;
  ctx.fillStyle = '#042E09';
  for (let i = 0; i < 58; i++) {
    const bw = (i * 7 + route.x5ClubPointsReward) % 3 === 0 ? 4 : 2;
    if ((i + route.baskets.length) % 2 === 0 || i % 5 === 0) {
      ctx.fillRect(bx, barTop, bw, 44);
    }
    bx += bw + 3;
    if (bx > width - padX - 68) break;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#616860';
  ctx.font = '11px monospace';
  ctx.fillText('Спасибо, что спасаете продукты вместе с Выручаем.AI', width / 2, barTop + 68);

  const link = document.createElement('a');
  link.download = `chek-dobra-${route.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function VolunteerPanel({
  routes,
  completedRouteIds,
  donatedRouteIds,
  onCompleteRoute,
  onDonatePoints,
  forceShowReceipt,
}: VolunteerPanelProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [showReceipt, setShowReceipt] = useState(Boolean(forceShowReceipt));
  const [copied, setCopied] = useState(false);
  const [qcChecks, setQcChecks] = useState<Record<string, [boolean, boolean, boolean]>>({});
  const [expandedRecipes, setExpandedRecipes] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (forceShowReceipt) {
      setActiveIdx(0);
      setShowReceipt(true);
    }
  }, [forceShowReceipt]);

  const route = routes[activeIdx] ?? routes[0];
  const a4Route = useMemo(() => (route ? buildRouteA4Model(route) : null), [route]);

  if (!route || !a4Route) {
    return (
      <div className="rounded-card border border-x5-border bg-white p-10 text-center text-sm text-x5-muted">
        Сначала добавьте партии во вкладке «Магазин», чтобы сформировать маршруты.
      </div>
    );
  }

  const isCompleted = completedRouteIds.has(route.id);
  const isDonated = donatedRouteIds.has(route.id);
  const checks = qcChecks[route.id] ?? [true, true, true];

  const toggleCheck = (idx: 0 | 1 | 2) => {
    setQcChecks((prev) => {
      const curr = prev[route.id] ?? [true, true, true];
      const next: [boolean, boolean, boolean] = [...curr] as [boolean, boolean, boolean];
      next[idx] = !next[idx];
      return { ...prev, [route.id]: next };
    });
  };

  const toggleRecipe = (basketId: string) => {
    setExpandedRecipes((prev) => {
      const next = new Set(prev);
      if (next.has(basketId)) next.delete(basketId);
      else next.add(basketId);
      return next;
    });
  };

  const handleCopyReceipt = async () => {
    const text = [
      'X5 Клуб и фонд «Выручаем» — Чек добра',
      `Волонтёр: ${route.volunteer.name} (${route.volunteer.organization})`,
      `Магазин: ${route.store.name}`,
      `Спасено продуктов: ${formatNum(route.totalWeightKg)} кг (${route.grechkaEquivalentPacks} пач. гречки)`,
      `Получили помощь: ${pluralizeFamilies(route.baskets.length)}`,
      `Снижение выбросов CO2: ${formatNum(route.co2SavedKg)} кг`,
      `Начислено X5 Клуб: +${pluralizePoints(route.x5ClubPointsReward)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const visibleStops = route.stops.slice(1);

  return (
    <>
    <div className="space-y-6 print:hidden">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-x5-forest sm:text-[30px] sm:leading-[1.15]">
            Маршрутный лист волонтёра
          </h1>
          <p className="mt-1 text-sm text-x5-muted">
            Выдача в магазине, электронный акт передачи и начисление баллов X5 Клуба
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full bg-x5-forest px-4 py-2 text-xs font-medium text-white transition hover:bg-x5-green-deep"
        >
          <Printer className="h-3.5 w-3.5 text-x5-lime" strokeWidth={1.8} />
          Печать маршрута A4
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Липкая колонка: карта X5 Клуба + обновлённый список рейсов */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          {/* Фирменная карта лояльности X5 Клуба (эталон 6/5) */}
          <div className="x5-botanical-dark rounded-tl-[24px] rounded-br-[24px] rounded-tr-[10px] rounded-bl-[10px] p-5 text-white shadow-x5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <X5LeafMark size={18} />
                <span className="text-xs font-semibold tracking-wide text-white">X5 Клуб</span>
              </div>
              <span className="text-[11px] text-x5-lime">Карта волонтёра</span>
            </div>
            <div className="mt-4 tabular-nums text-2xl font-medium text-white">
              {(
                route.volunteer.x5ClubPoints +
                (isCompleted && !isDonated ? route.x5ClubPointsReward : 0)
              ).toLocaleString('ru-RU')}{' '}
              <span className="text-sm font-normal text-x5-lime">баллов</span>
            </div>
            <div className="mt-1 text-xs text-white/70">
              {route.volunteer.name} · {route.volunteer.organization}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3 text-[11px] text-white/75">
              <span>За текущий рейс</span>
              <span className="font-medium text-x5-lime">
                +{pluralizePoints(route.x5ClubPointsReward)}
              </span>
            </div>
          </div>

          {/* Аккуратные карточки активных рейсов с прогрессом загрузки */}
          <div className="overflow-hidden rounded-card border border-x5-border bg-white">
            <div className="flex items-center justify-between border-b border-x5-border px-5 py-3.5">
              <span className="text-sm font-semibold text-x5-forest">
                Активные рейсы ({routes.length})
              </span>
              <span className="text-xs text-x5-caption">Текущая волна</span>
            </div>
            <div className="divide-y divide-x5-border">
              {routes.map((r, i) => {
                const done = completedRouteIds.has(r.id);
                const selected = i === activeIdx;
                const loadPct = Math.min(
                  100,
                  Math.round((r.totalWeightKg / r.volunteer.maxCapacityKg) * 100)
                );
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setActiveIdx(i);
                      setShowReceipt(done);
                    }}
                    className={`relative flex w-full items-start gap-3.5 px-5 py-4 text-left transition-colors ${
                      selected
                        ? 'bg-[#F3FAF0]'
                        : 'bg-white hover:bg-[#FAFBF9]'
                    }`}
                  >
                    {selected && (
                      <span className="absolute inset-y-0 left-0 w-[3px] bg-x5-green" />
                    )}

                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-x5-forest text-x5-lime'
                          : 'bg-[#EFF3EE] text-x5-forest'
                      }`}
                    >
                      {initials(r.volunteer.name)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-x5-forest">
                          {r.volunteer.name}
                        </span>
                        <span
                          className={`shrink-0 tabular-nums text-xs font-medium ${
                            done ? 'text-x5-green-deep' : 'text-x5-muted'
                          }`}
                        >
                          {done ? 'Завершён' : `${r.totalDurationMinutes} мин`}
                        </span>
                      </div>

                      <div className="mt-0.5 text-xs text-x5-muted">
                        {r.volunteer.organization},{' '}
                        {TRANSPORT_LABELS[r.volunteer.transport].toLowerCase()}
                      </div>

                      <div className="mt-2 flex items-center gap-2 text-xs text-x5-ink">
                        <StoreChainMark chain={r.store.chain} />
                        <span className="truncate font-medium">
                          {r.store.name}
                        </span>
                        <span className="shrink-0 text-x5-muted">
                          · {pluralizeAddresses(r.baskets.length)}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between text-xs tabular-nums">
                        <span className="text-x5-muted">
                          {formatNum(r.totalWeightKg)} из {r.volunteer.maxCapacityKg} кг
                        </span>
                        <span className="font-medium text-x5-green-deep">
                          +{pluralizePoints(r.x5ClubPointsReward)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-x5-border/70">
                        <div
                          className="h-full rounded-full bg-x5-green/80 transition-all"
                          style={{ width: `${loadPct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Карточка выбранного маршрута — премиальный таймлайн без стен текста */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-card border border-x5-border bg-white">
            {/* Шапка волонтёра */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-x5-border px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-x5-forest text-sm font-semibold text-x5-lime">
                  {initials(route.volunteer.name)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-x5-forest">{route.volunteer.name}</h2>
                    {route.requiresColdChain && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-x5-mint px-2.5 py-0.5 text-xs font-medium text-x5-green-deep">
                        <Snowflake className="h-3 w-3" strokeWidth={1.8} />
                        С термокоробом
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-x5-muted">
                    {route.volunteer.organization} · {route.volunteer.level}
                  </div>
                </div>
              </div>

              <div className="text-right tabular-nums">
                <div className="text-xs text-x5-muted">За этот рейс</div>
                <div className="text-base font-semibold text-x5-green-deep">
                  +{pluralizePoints(route.x5ClubPointsReward)} X5 Клуба
                </div>
              </div>
            </div>

            {/* Параметры рейса */}
            <div className="grid grid-cols-3 divide-x divide-x5-border border-b border-x5-border bg-[#F8FAF7]">
              <div className="px-6 py-4">
                <div className="text-xs text-x5-muted">Загрузка</div>
                <div className="mt-0.5 tabular-nums text-base font-semibold text-x5-forest">
                  {formatNum(route.totalWeightKg)} из {route.volunteer.maxCapacityKg} кг
                </div>
              </div>
              <div className="px-6 py-4">
                <div className="text-xs text-x5-muted">Дистанция</div>
                <div className="mt-0.5 tabular-nums text-base font-semibold text-x5-forest">
                  {formatNum(route.totalDistanceKm)} км
                </div>
                {route.savedDistanceKm > 0 && (
                  <div className="text-xs text-x5-green-deep">
                    короче на {formatNum(route.savedDistanceKm)} км
                  </div>
                )}
              </div>
              <div className="px-6 py-4">
                <div className="text-xs text-x5-muted">Время в пути</div>
                <div className="mt-0.5 tabular-nums text-base font-semibold text-x5-forest">
                  {route.totalDurationMinutes} мин
                </div>
                <div className="text-xs text-x5-green-deep">
                  быстрее на {route.savedMinutes} мин
                </div>
              </div>
            </div>

            {/* Остановки маршрута с вертикальным таймлайном */}
            <div className="px-6 py-2">
              {visibleStops.map((stop, idx) => {
                const isLast = idx === visibleStops.length - 1;
                const recipeOpen = stop.basket ? expandedRecipes.has(stop.basket.id) : false;

                return (
                  <div
                    key={stop.id}
                    className={`relative flex gap-4 py-5 ${
                      !isLast ? 'border-b border-x5-border/70' : ''
                    }`}
                  >
                    {/* Вертикальная линия таймлайна */}
                    <div className="relative flex flex-col items-center">
                      <div
                        className={`z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${
                          stop.type === 'store'
                            ? 'bg-x5-green ring-4 ring-x5-mint'
                            : 'bg-x5-forest'
                        }`}
                      >
                        {idx + 1}
                      </div>
                      {!isLast && (
                        <div className="mt-1.5 w-[1.5px] flex-1 bg-x5-border" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 pb-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {stop.type === 'store' && <StoreChainMark chain={route.store.chain} />}
                          <span className="text-[15px] font-semibold text-x5-forest">
                            {stop.label}
                          </span>
                          {stop.type === 'store' && (
                            <span className="rounded-md bg-x5-mint px-2 py-0.5 text-[11px] font-medium text-x5-green-deep">
                              Выдача партии
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 tabular-nums text-xs text-x5-muted">
                          через {stop.etaMinutes} мин · {formatNum(stop.distanceFromPrevKm)} км
                        </span>
                      </div>

                      {stop.type === 'store' ? (
                        <div className="mt-2.5 space-y-3">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-x5-muted">
                            <span>{route.store.address}</span>
                            <span className="text-x5-border">·</span>
                            <span>
                              Код на кассе:{' '}
                              <span className="rounded-md border border-x5-border bg-[#F8FAF7] px-2 py-0.5 font-mono font-semibold text-x5-forest">
                                X5-842
                              </span>
                            </span>
                          </div>

                          {/* Кастомный чистый чек-лист приёмки (без грубых нативных чекбоксов) */}
                          <div className="rounded-xl border border-x5-border bg-[#F8FAF7] p-4">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-x5-forest">
                                Проверка при получении
                              </span>
                              <button
                                type="button"
                                onClick={() => downloadHandoverAct(route)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-x5-border bg-white px-3 py-1 text-xs font-medium text-x5-forest transition hover:border-x5-green hover:text-x5-green-deep"
                              >
                                <FileText className="h-3.5 w-3.5 text-x5-green" strokeWidth={1.8} />
                                Скачать электронный акт
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {[
                                'Сроки годности сверены',
                                'Упаковка не повреждена',
                                'Температурный режим соблюдён',
                              ].map((label, cIdx) => {
                                const checked = checks[cIdx];
                                return (
                                  <button
                                    key={label}
                                    type="button"
                                    onClick={() => toggleCheck(cIdx as 0 | 1 | 2)}
                                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                                      checked
                                        ? 'border-x5-green/30 bg-white text-x5-forest'
                                        : 'border-x5-border bg-transparent text-x5-muted'
                                    }`}
                                  >
                                    <span
                                      className={`flex h-4 w-4 items-center justify-center rounded-[5px] transition-colors ${
                                        checked
                                          ? 'bg-x5-green text-white'
                                          : 'border border-x5-caption bg-white'
                                      }`}
                                    >
                                      {checked && <Check className="h-3 w-3" strokeWidth={2.5} />}
                                    </span>
                                    <span>{label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ) : (
                        stop.basket && (
                          <div className="mt-2.5 space-y-3">
                            {/* Краткая строка ключевых фактов о семье + теги ограничений */}
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-x5-muted">
                              <span>
                                {pluralize(
                                  stop.basket.family.membersCount,
                                  'человек',
                                  'человека',
                                  'человек'
                                )}
                              </span>
                              <span className="text-x5-border">·</span>
                              <span>без доставки {stop.basket.family.daysSinceLastHelp} дн.</span>
                              <span className="text-x5-border">·</span>
                              <span className="font-medium text-x5-forest">
                                {formatNum(stop.basket.totalWeightKg)} кг (на{' '}
                                {formatNum(stop.basket.daysCovered)} дн.)
                              </span>
                              {stop.basket.family.restrictions.length > 0 && (
                                <span className="rounded-md bg-[#F5F0FA] px-2 py-0.5 text-[11px] font-medium text-x5-lilac">
                                  {stop.basket.family.restrictionNotes}
                                </span>
                              )}
                              {(stop.basket.family.householdConstraints ?? []).map((hc) => (
                                <span
                                  key={hc}
                                  className="rounded-md border border-x5-border bg-[#F8FAF7] px-2 py-0.5 text-[11px] font-medium text-x5-ink"
                                >
                                  {HOUSEHOLD_LABELS[hc]}
                                </span>
                              ))}
                            </div>

                            {/* Чистые продуктовые чипы состава (вместо длинной строки с "(1 сет)") */}
                            <div className="flex flex-wrap gap-1.5">
                              {stop.basket.items.map((a) => (
                                <span
                                  key={a.item.id}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3F6F2] px-2.5 py-1 text-xs text-x5-forest"
                                >
                                  <span className="font-medium">{a.item.name}</span>
                                  <span className="text-x5-muted">
                                    {formatUnit(a.allocatedUnits, a.item.unit)}
                                  </span>
                                </span>
                              ))}
                            </div>

                            {/* Аккуратная сворачиваемая карточка «Ясный рецепт от Food.ru» */}
                            <div className="rounded-xl border border-x5-border/80 bg-[#FAFBF9]">
                              <button
                                type="button"
                                onClick={() => toggleRecipe(stop.basket!.id)}
                                className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-x5-mint/50"
                              >
                                <div className="flex min-w-0 items-center gap-2 text-xs">
                                  <BookOpen
                                    className="h-3.5 w-3.5 shrink-0 text-x5-green"
                                    strokeWidth={1.8}
                                  />
                                  <span className="truncate font-medium text-x5-forest">
                                    Ясный рецепт: {stop.basket.clearRecipe.title}
                                  </span>
                                  <span className="hidden shrink-0 text-x5-caption sm:inline">
                                    · {stop.basket.clearRecipe.prepMinutes} мин · Food.ru
                                  </span>
                                </div>
                                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-x5-muted">
                                  {recipeOpen ? 'Свернуть' : 'Шаги'}
                                  {recipeOpen ? (
                                    <ChevronUp className="h-3.5 w-3.5" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  )}
                                </span>
                              </button>
                              {recipeOpen && (
                                <ol className="space-y-1.5 border-t border-x5-border/70 px-3.5 py-3 text-xs text-x5-muted">
                                  {stop.basket.clearRecipe.stepsList.map((stepText, sIdx) => (
                                    <li key={sIdx} className="flex gap-2">
                                      <span className="font-semibold text-x5-green-deep">
                                        {sIdx + 1}.
                                      </span>
                                      <span>{stepText}</span>
                                    </li>
                                  ))}
                                </ol>
                              )}
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Завершение и Чек добра */}
            <div className="border-t border-x5-border bg-[#F8FAF7] p-6">
              {!isCompleted ? (
                <button
                  type="button"
                  onClick={() => {
                    onCompleteRoute(route.id);
                    setShowReceipt(true);
                  }}
                  className="group flex w-full items-center justify-between rounded-full bg-x5-green py-1.5 pl-6 pr-1.5 text-sm font-medium text-white transition-colors hover:bg-x5-green-deep"
                >
                  <span>Подтвердить доставку и начислить баллы X5 Клуба</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20">
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowReceipt((v) => !v)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-x5-forest px-5 py-3 text-sm font-medium text-white transition hover:bg-x5-green-deep"
                >
                  <Receipt className="h-4 w-4 text-x5-lime" strokeWidth={1.8} />
                  {showReceipt ? 'Скрыть Чек добра' : 'Открыть Чек добра'}
                </button>
              )}

              {showReceipt && (
                <div className="mt-5 rounded-card border border-x5-border bg-white p-6 font-mono text-xs text-x5-forest">
                  <div className="text-center text-sm font-semibold tracking-wider">
                    X5 КЛУБ × ФОНД «ВЫРУЧАЕМ»
                  </div>
                  <div className="mb-4 text-center text-[11px] text-x5-caption">
                    ЧЕК ДОБРА · ДОСТАВКА ЗАВЕРШЕНА
                  </div>
                  <div className="space-y-2 border-y border-dashed border-x5-border py-3.5">
                    <div className="flex justify-between">
                      <span className="text-x5-muted">ВОЛОНТЁР</span>
                      <span className="font-semibold">{route.volunteer.name.toUpperCase()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-x5-muted">СПАСЕНО ПРОДУКТОВ</span>
                      <span className="font-semibold">{formatNum(route.totalWeightKg)} КГ</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-x5-muted">В ПАЧКАХ ГРЕЧКИ</span>
                      <span className="font-semibold">{route.grechkaEquivalentPacks} ПАЧ.</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-x5-muted">ПОЛУЧИЛИ ПОМОЩЬ</span>
                      <span className="font-semibold">
                        {pluralizeFamilies(route.baskets.length, true)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-x5-muted">СНИЖЕНИЕ CO₂</span>
                      <span className="font-semibold">{formatNum(route.co2SavedKg)} КГ</span>
                    </div>
                  </div>
                  <div className="mt-3.5 flex items-center justify-between text-sm font-semibold">
                    <span>НАЧИСЛЕНО X5 КЛУБ</span>
                    <span className="text-x5-green-deep">+{route.x5ClubPointsReward} БАЛЛОВ</span>
                  </div>

                  <div className="mt-4 font-sans">
                    {!isDonated ? (
                      <button
                        type="button"
                        onClick={() => onDonatePoints(route.id)}
                        className="flex w-full items-center justify-center gap-2 rounded-full border border-x5-green bg-x5-mint px-4 py-2.5 text-xs font-medium text-x5-forest transition hover:bg-x5-green hover:text-white"
                      >
                        <Heart className="h-3.5 w-3.5" strokeWidth={1.8} />
                        Перевести {pluralizePoints(route.x5ClubPointsReward)} в фонд «Выручаем»
                      </button>
                    ) : (
                      <div className="flex items-center justify-center gap-2 rounded-full bg-x5-pistachio px-4 py-2.5 text-xs font-medium text-x5-forest">
                        <CheckCircle2 className="h-3.5 w-3.5 text-x5-green-deep" strokeWidth={2} />
                        Баллы переведены в фонд без комиссии (+
                        {Math.round(route.x5ClubPointsReward / 10)} ₽ на сертификаты)
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 font-sans">
                    <button
                      type="button"
                      onClick={() => downloadReceiptPng(route)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-x5-forest px-4 py-2.5 text-xs font-medium text-white transition hover:bg-x5-green-deep"
                    >
                      <Download className="h-3.5 w-3.5" strokeWidth={1.8} />
                      Скачать чек (PNG)
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyReceipt()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-x5-border bg-white px-4 py-2.5 text-xs font-medium text-x5-charcoal transition hover:border-x5-forest"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-x5-green" strokeWidth={2} />
                          Скопировано
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.8} />
                          Скопировать
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>

    {/* Чистый печатный маршрутный лист и АПП формата A4 */}
    <section
      className="hidden print:block text-black"
      aria-label="Печатный маршрутный лист волонтёра A4"
    >
      <div className="border-b-2 border-[#042E09] pb-3">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#3A8918]">
              Выручаем.AI · X5 × Фонд «Выручаем»
            </div>
            <h1 className="mt-1 text-xl font-semibold text-[#042E09]">
              Маршрутный лист волонтёра и Акт приёма-передачи
            </h1>
          </div>
          <div className="text-right text-xs text-neutral-600 tabular-nums">
            <div className="font-semibold text-[#042E09]">{a4Route.docNumber}</div>
            <div>{a4Route.dateLabel}</div>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 border border-neutral-300 bg-neutral-50 p-3 text-xs">
        <div className="space-y-1">
          <div>
            <strong>Площадка-донор:</strong> {a4Route.storeName}
          </div>
          <div className="text-neutral-700">{a4Route.storeAddress}</div>
          <div>
            <strong>Код выдачи на кассе:</strong>{' '}
            <span className="font-mono font-semibold">{a4Route.checkoutCode}</span>
          </div>
        </div>
        <div className="space-y-1">
          <div>
            <strong>Волонтёр:</strong> {a4Route.volunteerName} ({a4Route.volunteerOrg})
          </div>
          <div>
            <strong>Транспорт / режим:</strong> {a4Route.transportLabel} · {a4Route.coldChainLabel}
          </div>
          <div className="tabular-nums">
            <strong>Итого:</strong> {a4Route.totalWeightLabel} · {a4Route.familiesCountLabel} ·{' '}
            {a4Route.totalDistanceLabel} ({a4Route.totalDurationLabel})
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-4 border border-neutral-300 px-3 py-2 text-[11px]">
        <span className="font-semibold text-[#042E09]">Контроль при выдаче в магазине:</span>
        <span>[ ] Сроки годности сверены</span>
        <span>[ ] Упаковка не повреждена</span>
        <span>[ ] Температурный режим соблюдён</span>
      </div>

      <table className="mt-4 w-full border-collapse text-xs">
        <thead>
          <tr className="border-b-2 border-neutral-800 text-left text-[11px] uppercase text-neutral-700">
            <th className="w-7 py-2 pr-2">№</th>
            <th className="py-2 pr-2">Получатель и условия</th>
            <th className="py-2 pr-2">Состав продуктового набора</th>
            <th className="w-20 py-2 pr-2 text-right">Вес / ETA</th>
            <th className="w-28 py-2 text-right">Подпись</th>
          </tr>
        </thead>
        <tbody>
          {a4Route.stops.map((stop) => (
            <tr key={stop.stepNumber} className="border-b border-neutral-200 align-top">
              <td className="py-2.5 pr-2 font-semibold text-[#042E09]">{stop.stepNumber}</td>
              <td className="py-2.5 pr-2">
                <div className="font-semibold text-neutral-900">{stop.familyLabel}</div>
                <div className="mt-0.5 text-[11px] text-neutral-600">
                  {stop.membersLabel} · {stop.dietAndHousehold}
                </div>
              </td>
              <td className="py-2.5 pr-2">
                <ul className="space-y-0.5">
                  {stop.itemsSummary.map((itemText, i) => (
                    <li key={i}>• {itemText}</li>
                  ))}
                </ul>
                <div className="mt-1 text-[10px] text-neutral-600">
                  <strong>Ясный рецепт (Food.ru):</strong> {stop.recipeTitle} — {stop.recipeSteps}
                </div>
              </td>
              <td className="py-2.5 pr-2 text-right tabular-nums">
                <div className="font-semibold">{stop.weightLabel}</div>
                <div className="text-[10px] text-neutral-600">{stop.etaLabel}</div>
              </td>
              <td className="py-2.5 text-right text-neutral-400">____________</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 grid grid-cols-2 gap-6 border-t border-neutral-300 pt-4 text-xs text-neutral-700">
        <div>
          <div>Сдал (сотрудник магазина): ________________________</div>
          <div className="mt-1 text-[10px] text-neutral-500">
            Запрещённые категории (сырое мясо/рыба, алкоголь, просрочка) отсутствуют
          </div>
        </div>
        <div className="text-right">
          <div>Принял (волонтёр): ________________________</div>
          <div className="mt-1 text-[10px] text-neutral-500">
            Сформировано в Выручаем.AI · начисление баллов X5 Клуба после закрытия рейса
          </div>
        </div>
      </div>
    </section>
    </>
  );
}
