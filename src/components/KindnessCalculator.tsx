import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, HeartHandshake, Printer } from 'lucide-react';
import { DietaryTag } from '../types';
import {
  buildKindnessBasket,
  RECIPIENT_PRESETS,
  RecipientPreset,
} from '../algorithms/kindnessCalc';
import { formatNum, pluralize, TAG_LABELS } from '../data/mockData';
import {
  buildKindnessA4Model,
  buildKindnessShoppingText,
} from '../utils/printFormatters';

export interface CalculatorPrefill {
  budgetRub: number;
  familyMembers: number;
  restrictions: DietaryTag[];
  noStove?: boolean;
  familyLabel?: string;
}

const BUDGET_PRESETS = [1000, 1500, 2500, 5000];
const DIET_OPTIONS: { tag: DietaryTag; label: string }[] = [
  { tag: 'sugar', label: 'Без сахара (диабет)' },
  { tag: 'gluten', label: 'Без глютена' },
  { tag: 'lactose', label: 'Без лактозы' },
  { tag: 'nuts', label: 'Без орехов' },
];

export function KindnessCalculator({ prefill }: { prefill?: CalculatorPrefill | null }) {
  const [budgetRub, setBudgetRub] = useState(prefill?.budgetRub ?? 2500);
  const [familyMembers, setFamilyMembers] = useState(prefill?.familyMembers ?? 3);
  const [restrictions, setRestrictions] = useState<DietaryTag[]>(prefill?.restrictions ?? []);
  const [noStove, setNoStove] = useState(prefill?.noStove ?? false);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    prefill ? null : 'family-2-1'
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    setBudgetRub(prefill.budgetRub);
    setFamilyMembers(prefill.familyMembers);
    setRestrictions(prefill.restrictions);
    setNoStove(Boolean(prefill.noStove));
    setActivePresetId(null);
  }, [prefill]);

  const activePreset = useMemo(
    () => RECIPIENT_PRESETS.find((p) => p.id === activePresetId) ?? null,
    [activePresetId]
  );

  const basket = useMemo(
    () => buildKindnessBasket(budgetRub, familyMembers, restrictions, { noStove }),
    [budgetRub, familyMembers, restrictions, noStove]
  );

  const printParams = useMemo(
    () => ({
      budgetRub,
      familyMembers,
      restrictions,
      noStove,
      recipientLabel: prefill?.familyLabel ?? activePreset?.title,
    }),
    [budgetRub, familyMembers, restrictions, noStove, prefill?.familyLabel, activePreset?.title]
  );

  const a4Model = useMemo(
    () => buildKindnessA4Model(basket, printParams),
    [basket, printParams]
  );

  const applyPreset = (preset: RecipientPreset) => {
    setActivePresetId(preset.id);
    setBudgetRub(preset.budgetRub);
    setFamilyMembers(preset.familyMembers);
    setRestrictions([...preset.restrictions]);
    setNoStove(preset.noStove);
  };

  const toggleRestriction = (tag: DietaryTag) => {
    setActivePresetId(null);
    setRestrictions((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const totalMacroG = basket.totalProteinG + basket.totalFatG + basket.totalCarbsG;
  const proteinPct = totalMacroG > 0 ? Math.round((basket.totalProteinG / totalMacroG) * 100) : 0;
  const fatPct = totalMacroG > 0 ? Math.round((basket.totalFatG / totalMacroG) * 100) : 0;
  const carbsPct = totalMacroG > 0 ? Math.max(0, 100 - proteinPct - fatPct) : 0;

  const handleCopyShoppingList = async () => {
    const text = buildKindnessShoppingText(basket, printParams);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handlePrintA4 = () => {
    window.print();
  };

  return (
    <>
      <div className="space-y-6 print:hidden">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-medium tracking-tight text-x5-forest sm:text-[30px] sm:leading-[1.15]">
              Калькулятор «Корзины доброты»
            </h1>
            <p className="mt-1 text-sm text-x5-muted">
              {prefill?.familyLabel
                ? `Подбор под цифровой сертификат для: ${prefill.familyLabel}`
                : 'Подбор сбалансированного продуктового набора по ценам «Пятёрочки» с защитой от дефицита белка'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintA4}
              className="inline-flex items-center gap-2 rounded-full bg-x5-forest px-4 py-2 text-xs font-medium text-white transition hover:bg-x5-green-deep"
            >
              <Printer className="h-3.5 w-3.5 text-x5-lime" strokeWidth={1.8} />
              Печать листа A4
            </button>

            <button
              type="button"
              onClick={() => void handleCopyShoppingList()}
              className="inline-flex items-center gap-2 rounded-full border border-x5-border bg-white px-4 py-2 text-xs font-medium text-x5-forest transition hover:border-x5-forest"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-x5-green" strokeWidth={2} />
                  Список скопирован
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-x5-green" strokeWidth={1.8} />
                  Скопировать список для магазина
                </>
              )}
            </button>
          </div>
        </div>

        {/* Типовые шаблоны получателей фонда «Выручаем» */}
        <div className="rounded-card border border-x5-border bg-white p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs font-semibold text-x5-forest">
              Шаблоны получателей фонда «Выручаем»
            </span>
            <span className="text-xs text-x5-caption">
              Быстрый подбор бюджета, диеты и бытовых условий
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {RECIPIENT_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                    isSelected
                      ? 'border-x5-green bg-x5-mint shadow-sm'
                      : 'border-x5-border bg-[#FAFBF9] hover:border-x5-forest/40 hover:bg-white'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-1.5">
                    <span className="text-xs font-semibold text-x5-forest">{preset.title}</span>
                    <span className="shrink-0 tabular-nums text-[11px] font-medium text-x5-green-deep">
                      {preset.budgetRub.toLocaleString('ru-RU')} ₽
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-x5-muted">{preset.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Единая полоса итогов набора */}
        <div className="grid grid-cols-2 divide-y divide-x5-border overflow-hidden rounded-card border border-x5-border bg-x5-sage lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <div className="bg-x5-mint px-6 py-5">
            <div className="text-xs text-x5-muted">Стоимость набора</div>
            <div className="mt-1.5 tabular-nums text-3xl font-medium tracking-tight text-x5-forest">
              {basket.totalRub.toLocaleString('ru-RU')} ₽
            </div>
            <div className="mt-1 text-xs text-x5-green-deep">
              Остаток бюджета {basket.remainingBudgetRub.toLocaleString('ru-RU')} ₽
            </div>
          </div>

          <div className="px-6 py-5">
            <div className="text-xs text-x5-muted">Запас питания</div>
            <div className="mt-1.5 tabular-nums text-3xl font-medium tracking-tight text-x5-forest">
              {pluralize(basket.personDays, 'человеко-день', 'человеко-дня', 'человеко-дней')}
            </div>
            <div className="mt-1 text-xs text-x5-muted">
              Примерно {formatNum(basket.daysForFamily)} дн. для семьи из {familyMembers} чел.
            </div>
          </div>

          <div className="px-6 py-5">
            <div className="text-xs text-x5-muted">Общий вес и калории</div>
            <div className="mt-1.5 tabular-nums text-3xl font-medium tracking-tight text-x5-forest">
              {formatNum(basket.totalWeightKg)} кг
            </div>
            <div className="mt-1 text-xs text-x5-muted">
              {basket.totalKcal.toLocaleString('ru-RU')} ккал ({basket.grechkaPacksEquivalent} пач.
              гречки)
            </div>
          </div>

          <div className="bg-x5-pistachio px-6 py-5">
            <div className="text-xs text-x5-forest/75">Оплата баллами X5 Клуба</div>
            <div className="mt-1.5 tabular-nums text-3xl font-medium tracking-tight text-x5-forest">
              {basket.x5ClubPointsCost.toLocaleString('ru-RU')} б.
            </div>
            <div className="mt-1 text-xs text-x5-forest/80">
              Курс 10 баллов = 1 ₽ в фонде «Выручаем»
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Параметры подбора */}
          <div className="space-y-5 lg:col-span-4">
            <div className="space-y-5 rounded-card border border-x5-border bg-x5-sage p-6">
              <div>
                <div className="flex items-baseline justify-between text-sm">
                  <label className="font-medium text-x5-forest">Бюджет набора</label>
                  <span className="tabular-nums font-semibold text-x5-green-deep">
                    {budgetRub.toLocaleString('ru-RU')} ₽
                  </span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={8000}
                  step={100}
                  value={budgetRub}
                  onChange={(e) => {
                    setActivePresetId(null);
                    setBudgetRub(Number(e.target.value));
                  }}
                  className="x5-range mt-3 w-full"
                />
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {BUDGET_PRESETS.map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => {
                        setActivePresetId(null);
                        setBudgetRub(amount);
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        budgetRub === amount
                          ? 'bg-x5-forest text-white'
                          : 'border border-x5-border bg-white text-x5-charcoal hover:border-x5-forest'
                      }`}
                    >
                      {amount.toLocaleString('ru-RU')} ₽
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-x5-border pt-4">
                <div className="flex items-baseline justify-between text-sm">
                  <label className="font-medium text-x5-forest">Размер семьи</label>
                  <span className="tabular-nums font-semibold text-x5-forest">
                    {pluralize(familyMembers, 'человек', 'человека', 'человек')}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={familyMembers}
                  onChange={(e) => {
                    setActivePresetId(null);
                    setFamilyMembers(Number(e.target.value));
                  }}
                  className="x5-range mt-3 w-full"
                />
              </div>

              <div className="border-t border-x5-border pt-4">
                <div className="mb-2.5 text-sm font-medium text-x5-forest">
                  Диета и бытовые условия
                </div>
                <div className="space-y-2 text-xs text-x5-ink">
                  {DIET_OPTIONS.map((opt) => (
                    <label key={opt.tag} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={restrictions.includes(opt.tag)}
                        onChange={() => toggleRestriction(opt.tag)}
                        className="accent-x5-green"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                  <label className="flex cursor-pointer items-center gap-2 border-t border-x5-border/70 pt-2">
                    <input
                      type="checkbox"
                      checked={noStove}
                      onChange={() => {
                        setActivePresetId(null);
                        setNoStove((v) => !v);
                      }}
                      className="accent-x5-green"
                    />
                    <span className="font-medium text-x5-forest">Нет плиты (только чайник)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Пищевой баланс БЖУ */}
            <div className="rounded-card border border-x5-border bg-white p-6">
              <div className="text-sm font-semibold text-x5-forest">Пищевой баланс набора (БЖУ)</div>
              <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-x5-sage">
                <div className="bg-x5-forest" style={{ width: `${proteinPct}%` }} title="Белки" />
                <div
                  className="bg-x5-lime-bright"
                  style={{ width: `${fatPct}%` }}
                  title="Жиры"
                />
                <div className="bg-x5-green" style={{ width: `${carbsPct}%` }} title="Углеводы" />
              </div>
              <div className="mt-3 space-y-1.5 text-xs tabular-nums text-x5-muted">
                <div className="flex justify-between">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-x5-forest" />
                    Белки
                  </span>
                  <span className="font-medium text-x5-ink">
                    {basket.totalProteinG.toLocaleString('ru-RU')} г ({proteinPct}%)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-x5-lime-bright" />
                    Жиры
                  </span>
                  <span className="font-medium text-x5-ink">
                    {basket.totalFatG.toLocaleString('ru-RU')} г ({fatPct}%)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-x5-green" />
                    Углеводы
                  </span>
                  <span className="font-medium text-x5-ink">
                    {basket.totalCarbsG.toLocaleString('ru-RU')} г ({carbsPct}%)
                  </span>
                </div>
              </div>
              <div className="mt-4 rounded-xl bg-x5-mint p-3.5 text-xs">
                <div className="font-semibold text-x5-forest">
                  Защита от «скрытого голода» (МР 2.3.1.0253-21)
                </div>
                <div className="mt-1 tabular-nums text-x5-muted">
                  В этом наборе{' '}
                  <span className="font-semibold text-x5-green-deep">
                    {basket.proteinPerPersonDayG} г белка в день
                  </span>{' '}
                  ({basket.proteinNormPercent}% нормы Роспотребнадзора) против ~
                  {basket.baselineGrainOnlyProteinG} г в типовом наборе из одних круп и макарон.
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2 border-t border-x5-border pt-3 text-xs text-x5-muted">
                <HeartHandshake
                  className="mt-0.5 h-4 w-4 shrink-0 text-x5-green"
                  strokeWidth={1.8}
                />
                <span>
                  Продукты длительного хранения можно оставить в коробе «Корзины доброты» в любом из
                  4 000+ магазинов «Пятёрочка» и «Перекрёсток».
                </span>
              </div>
            </div>
          </div>

          {/* Состав подобранной корзины */}
          <div className="overflow-hidden rounded-card border border-x5-border bg-white lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-x5-border px-6 py-4">
              <h2 className="text-sm font-semibold text-x5-forest">
                Подобранный набор ({basket.lines.length} позиций)
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {noStove && (
                  <span className="rounded-md bg-x5-mint px-2 py-0.5 font-medium text-x5-green-deep">
                    Без варки на плите
                  </span>
                )}
                {restrictions.length > 0 && (
                  <span className="text-x5-lilac">
                    Исключено: {restrictions.map((r) => TAG_LABELS[r].toLowerCase()).join(', ')}
                  </span>
                )}
              </div>
            </div>

            <div className="divide-y divide-x5-border">
              {basket.lines.map((line) => (
                <div
                  key={line.product.id}
                  className="flex items-center justify-between gap-4 px-6 py-3.5 text-sm hover:bg-x5-sage/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-x5-forest">{line.product.name}</div>
                    <div className="mt-0.5 tabular-nums text-xs text-x5-muted">
                      {line.product.group} — {formatNum(line.subtotalKg)} кг,{' '}
                      {line.subtotalKcal.toLocaleString('ru-RU')} ккал
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <div className="font-semibold text-x5-forest">
                      {line.subtotalRub.toLocaleString('ru-RU')} ₽
                    </div>
                    <div className="text-xs text-x5-muted">
                      {line.quantity} {line.product.unitLabel} × {line.product.priceRub} ₽
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Чистый печатный лист формата A4 (виден только при печати / сохранении в PDF) */}
      <section className="hidden print:block text-black" aria-label="Печатный лист A4 Корзины доброты">
        <div className="border-b-2 border-[#042E09] pb-3">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#3A8918]">
                Фонд «Выручаем» × Пятёрочка × X5 Клуб
              </div>
              <h1 className="mt-1 text-xl font-semibold text-[#042E09]">{a4Model.title}</h1>
            </div>
            <div className="text-right text-xs text-neutral-600 tabular-nums">
              <div>Дата: {a4Model.dateLabel}</div>
              <div>Выручаем.AI</div>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-700">
            <span>
              <strong>Получатель:</strong> {a4Model.recipientSummary}
            </span>
            <span>
              <strong>Условия:</strong> {a4Model.constraintsLabel}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 border border-neutral-300 bg-neutral-50 p-3 text-xs tabular-nums">
          <div>
            <div className="text-[10px] uppercase text-neutral-500">Бюджет / Итого</div>
            <div className="mt-0.5 font-semibold text-[#042E09]">
              {a4Model.totalRubLabel} из {a4Model.budgetLabel}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-neutral-500">Запас питания</div>
            <div className="mt-0.5 font-semibold text-[#042E09]">
              {a4Model.personDaysLabel} ({a4Model.daysForFamilyLabel})
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-neutral-500">Вес и белок</div>
            <div className="mt-0.5 font-semibold text-[#042E09]">
              {a4Model.weightLabel} · {a4Model.proteinNormLabel}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-neutral-500">Эквивалент X5 Клуба</div>
            <div className="mt-0.5 font-semibold text-[#042E09]">{a4Model.x5PointsLabel}</div>
          </div>
        </div>

        <table className="mt-4 w-full border-collapse text-xs tabular-nums">
          <thead>
            <tr className="border-b-2 border-neutral-800 text-left text-[11px] uppercase text-neutral-700">
              <th className="w-7 py-2 pr-2">Взял</th>
              <th className="w-7 py-2 pr-2">№</th>
              <th className="py-2 pr-2">Товар (полка «Пятёрочки»)</th>
              <th className="py-2 pr-2">Группа</th>
              <th className="py-2 pr-2 text-right">Кол-во</th>
              <th className="py-2 pr-2 text-right">Вес</th>
              <th className="py-2 pr-2 text-right">Цена</th>
              <th className="py-2 text-right">Сумма</th>
            </tr>
          </thead>
          <tbody>
            {a4Model.rows.map((row) => (
              <tr key={row.index} className="border-b border-neutral-200">
                <td className="py-2 pr-2">
                  <span className="inline-block h-3.5 w-3.5 rounded-[2px] border border-neutral-700" />
                </td>
                <td className="py-2 pr-2 text-neutral-500">{row.index}</td>
                <td className="py-2 pr-2 font-medium text-neutral-900">{row.name}</td>
                <td className="py-2 pr-2 text-neutral-600">{row.group}</td>
                <td className="py-2 pr-2 text-right">{row.qtyText}</td>
                <td className="py-2 pr-2 text-right text-neutral-600">{row.weightText}</td>
                <td className="py-2 pr-2 text-right text-neutral-600">{row.unitPriceText}</td>
                <td className="py-2 text-right font-semibold">{row.subtotalRubText}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-neutral-800 font-semibold">
              <td colSpan={5} className="py-2.5 text-right">
                ИТОГО ПО СПИСКУ:
              </td>
              <td className="py-2.5 pr-2 text-right">{a4Model.weightLabel}</td>
              <td className="py-2.5 pr-2 text-right text-neutral-500">ост. {a4Model.remainingRubLabel}</td>
              <td className="py-2.5 text-right text-sm text-[#042E09]">{a4Model.totalRubLabel}</td>
            </tr>
          </tfoot>
        </table>

        <div className="mt-6 flex items-end justify-between border-t border-neutral-300 pt-4 text-[11px] text-neutral-600">
          <div className="max-w-md">
            Продукты длительного хранения можно передать в короб «Корзины доброты» в магазинах
            «Пятёрочка» и «Перекрёсток». Норма белка рассчитана по МР 2.3.1.0253-21 Роспотребнадзора.
          </div>
          <div className="text-right">
            <div>Собрал(а): _______________________</div>
            <div className="mt-2">Координатор: _____________________</div>
          </div>
        </div>
      </section>
    </>
  );
}
