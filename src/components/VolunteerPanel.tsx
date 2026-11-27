import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Heart,
  Receipt,
  Snowflake,
} from 'lucide-react';
import { VolunteerRoute } from '../types';
import {
  formatNum,
  HOUSEHOLD_LABELS,
  pluralizeAddresses,
  pluralizeFamilies,
  pluralizePoints,
  TRANSPORT_LABELS,
} from '../data/mockData';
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
          `     - ${a.item.name}: ${a.allocatedUnits} ${a.item.unit} (${formatNum(a.allocatedWeightKg)} кг, срок до ${formatNum(a.item.ttlHours)} ч)`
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

  useEffect(() => {
    if (forceShowReceipt) {
      setActiveIdx(0);
      setShowReceipt(true);
    }
  }, [forceShowReceipt]);

  const route = routes[activeIdx] ?? routes[0];

  if (!route) {
    return (
      <div className="rounded-card border border-x5-border bg-x5-sage p-10 text-center text-sm text-x5-muted">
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-x5-forest sm:text-[30px] sm:leading-[1.15]">
          Маршрутный лист волонтёра
        </h1>
        <p className="mt-1 text-sm text-x5-muted">
          Выдача в магазине, электронный акт передачи и начисление баллов X5 Клуба
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Липкая колонка: карта X5 Клуба + список рейсов */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          {/* Фирменная карта лояльности X5 Клуба (асимметричный уголок листка X5) */}
          <div className="x5-botanical-dark rounded-tl-[24px] rounded-br-[24px] rounded-tr-[10px] rounded-bl-[10px] p-5 text-white">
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

          <div className="overflow-hidden rounded-card border border-x5-border bg-white">
            <div className="border-b border-x5-border px-5 py-3.5 text-sm font-semibold text-x5-forest">
              Активные рейсы ({routes.length})
            </div>
            <div className="divide-y divide-x5-border">
              {routes.map((r, i) => {
                const done = completedRouteIds.has(r.id);
                const selected = i === activeIdx;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setActiveIdx(i);
                      setShowReceipt(done);
                    }}
                    className={`flex w-full items-start gap-3 px-5 py-4 text-left transition-colors ${
                      selected ? 'bg-x5-mint' : 'bg-white hover:bg-x5-sage/50'
                    }`}
                  >
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-x5-sage text-xs font-semibold text-x5-forest">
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
                        {r.volunteer.organization}, {TRANSPORT_LABELS[r.volunteer.transport].toLowerCase()}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-x5-ink">
                        <StoreChainMark chain={r.store.chain} />
                        <span className="truncate">
                          {r.store.name}, {pluralizeAddresses(r.baskets.length)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums">
                        <span className="text-x5-muted">
                          {formatNum(r.totalWeightKg)} из {r.volunteer.maxCapacityKg} кг
                        </span>
                        <span className="font-medium text-x5-green-deep">
                          +{pluralizePoints(r.x5ClubPointsReward)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Карточка выбранного маршрута */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-card border border-x5-border bg-white">
            {/* Шапка волонтёра */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-x5-border px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-x5-forest text-sm font-semibold text-white">
                  {initials(route.volunteer.name)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-x5-forest">{route.volunteer.name}</h2>
                    {route.requiresColdChain && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-x5-lilac-bg px-2.5 py-0.5 text-xs font-medium text-x5-lilac">
                        <Snowflake className="h-3 w-3" strokeWidth={1.8} />
                        С термокоробом
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-x5-muted">
                    {route.volunteer.organization} — {route.volunteer.level}. На счёте X5 Клуба{' '}
                    <span className="tabular-nums font-medium text-x5-ink">
                      {(
                        route.volunteer.x5ClubPoints +
                        (isCompleted && !isDonated ? route.x5ClubPointsReward : 0)
                      ).toLocaleString('ru-RU')}{' '}
                      б.
                    </span>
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

            {/* Единая полоса параметров рейса — чистый гротеск, русская запятая */}
            <div className="grid grid-cols-3 divide-x divide-x5-border border-b border-x5-border bg-x5-sage">
              <div className="px-6 py-3.5">
                <div className="text-xs text-x5-muted">Загрузка багажника</div>
                <div className="mt-0.5 tabular-nums text-base font-semibold text-x5-forest">
                  {formatNum(route.totalWeightKg)} из {route.volunteer.maxCapacityKg} кг
                </div>
              </div>
              <div className="px-6 py-3.5">
                <div className="text-xs text-x5-muted">Протяжённость</div>
                <div className="mt-0.5 tabular-nums text-base font-semibold text-x5-forest">
                  {formatNum(route.totalDistanceKm)} км
                </div>
                {route.savedDistanceKm > 0 && (
                  <div className="text-xs text-x5-green-deep">
                    короче на {formatNum(route.savedDistanceKm)} км
                  </div>
                )}
              </div>
              <div className="px-6 py-3.5">
                <div className="text-xs text-x5-muted">Время в пути</div>
                <div className="mt-0.5 tabular-nums text-base font-semibold text-x5-forest">
                  {route.totalDurationMinutes} мин
                </div>
                <div className="text-xs text-x5-green-deep">
                  быстрее на {route.savedMinutes} мин
                </div>
              </div>
            </div>

            {/* Остановки маршрута */}
            <div className="divide-y divide-x5-border">
              {route.stops.slice(1).map((stop, idx) => (
                <div key={stop.id} className="flex gap-4 px-6 py-4">
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${
                      stop.type === 'store' ? 'bg-x5-green' : 'bg-x5-forest'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {stop.type === 'store' && <StoreChainMark chain={route.store.chain} />}
                        <span className="text-sm font-semibold text-x5-forest">{stop.label}</span>
                        {stop.type === 'store' && (
                          <span className="text-xs text-x5-muted">выдача партии</span>
                        )}
                        {stop.basket &&
                          (stop.basket.family.householdConstraints ?? []).map((hc) => (
                            <span
                              key={hc}
                              className="rounded bg-x5-sage px-1.5 py-0.5 text-[11px] text-x5-muted"
                            >
                              {HOUSEHOLD_LABELS[hc]}
                            </span>
                          ))}
                      </div>
                      <span className="shrink-0 tabular-nums text-xs text-x5-muted">
                        через {stop.etaMinutes} мин, {formatNum(stop.distanceFromPrevKm)} км
                      </span>
                    </div>

                    {stop.type === 'store' ? (
                      <div className="mt-2 space-y-3">
                        <div className="text-xs text-x5-muted">
                          {route.store.address}. Код получения на кассе:{' '}
                          <span className="rounded bg-x5-sage px-1.5 py-0.5 font-mono font-semibold text-x5-forest">
                            X5-842
                          </span>
                        </div>

                        <div className="rounded-xl bg-x5-sage p-3.5 text-xs">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-x5-forest">
                              Проверка при получении
                            </span>
                            <button
                              type="button"
                              onClick={() => downloadHandoverAct(route)}
                              className="inline-flex items-center gap-1.5 font-medium text-x5-green-deep transition hover:text-x5-forest"
                            >
                              <FileText className="h-3.5 w-3.5" strokeWidth={1.8} />
                              Скачать электронный акт
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-x5-muted">
                            {[
                              'Сроки годности сверены',
                              'Упаковка не повреждена',
                              'Температурный режим соблюдён',
                            ].map((label, cIdx) => (
                              <label key={label} className="flex cursor-pointer items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={checks[cIdx]}
                                  onChange={() => toggleCheck(cIdx as 0 | 1 | 2)}
                                  className="accent-x5-green"
                                />
                                <span>{label}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      stop.basket && (
                        <div className="mt-1.5 space-y-2">
                          <div className="text-xs text-x5-ink">
                            {stop.basket.items
                              .map((a) => `${a.item.name} (${a.allocatedUnits} ${a.item.unit})`)
                              .join(', ')}
                          </div>
                          <p className="text-xs text-x5-muted">{stop.basket.aiExplanation}</p>
                          <div className="border-l-2 border-x5-lilac/50 pl-3 text-xs text-x5-muted">
                            <span className="font-medium text-x5-lilac">
                              Ясный рецепт от Food.ru — {stop.basket.clearRecipe.title}:
                            </span>{' '}
                            {stop.basket.clearRecipe.steps}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Завершение и Чек добра */}
            <div className="border-t border-x5-border bg-x5-sage/60 p-6">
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
  );
}
