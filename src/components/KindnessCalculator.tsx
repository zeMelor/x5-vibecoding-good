import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, HeartHandshake } from 'lucide-react';
import { DietaryTag } from '../types';
import { buildKindnessBasket } from '../algorithms/kindnessCalc';
import { formatNum, pluralize, TAG_LABELS } from '../data/mockData';

export interface CalculatorPrefill {
  budgetRub: number;
  familyMembers: number;
  restrictions: DietaryTag[];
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
  const [budgetRub, setBudgetRub] = useState(prefill?.budgetRub ?? 2000);
  const [familyMembers, setFamilyMembers] = useState(prefill?.familyMembers ?? 3);
  const [restrictions, setRestrictions] = useState<DietaryTag[]>(prefill?.restrictions ?? []);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    setBudgetRub(prefill.budgetRub);
    setFamilyMembers(prefill.familyMembers);
    setRestrictions(prefill.restrictions);
  }, [prefill]);

  const basket = useMemo(
    () => buildKindnessBasket(budgetRub, familyMembers, restrictions),
    [budgetRub, familyMembers, restrictions]
  );

  const toggleRestriction = (tag: DietaryTag) => {
    setRestrictions((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const totalMacroG = basket.totalProteinG + basket.totalFatG + basket.totalCarbsG;
  const proteinPct = totalMacroG > 0 ? Math.round((basket.totalProteinG / totalMacroG) * 100) : 0;
  const fatPct = totalMacroG > 0 ? Math.round((basket.totalFatG / totalMacroG) * 100) : 0;
  const carbsPct = totalMacroG > 0 ? Math.max(0, 100 - proteinPct - fatPct) : 0;

  const handleCopyShoppingList = async () => {
    const header = `Корзина доброты (бюджет ${budgetRub.toLocaleString('ru-RU')} ₽, ${pluralize(familyMembers, 'человек', 'человека', 'человек')}):`;
    const itemsText = basket.lines.map(
      (l) =>
        `— ${l.product.name}: ${l.quantity} ${l.product.unitLabel} (${l.subtotalRub.toLocaleString('ru-RU')} ₽)`
    );
    const footer = `Итого: ${basket.totalRub.toLocaleString('ru-RU')} ₽ · ${formatNum(basket.totalWeightKg)} кг · ${pluralize(basket.personDays, 'человеко-день', 'человеко-дня', 'человеко-дней')} питания.`;
    try {
      await navigator.clipboard.writeText([header, ...itemsText, footer].join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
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
          <div className="rounded-card border border-x5-border bg-x5-sage p-6 space-y-5">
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
                onChange={(e) => setBudgetRub(Number(e.target.value))}
                className="x5-range mt-3 w-full"
              />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {BUDGET_PRESETS.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setBudgetRub(amount)}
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
                onChange={(e) => setFamilyMembers(Number(e.target.value))}
                className="x5-range mt-3 w-full"
              />
            </div>

            <div className="border-t border-x5-border pt-4">
              <div className="mb-2.5 text-sm font-medium text-x5-forest">
                Ограничения и аллергии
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
              </div>
            </div>
          </div>

          {/* Пищевой баланс БЖУ */}
          <div className="rounded-card border border-x5-border bg-white p-6">
            <div className="text-sm font-semibold text-x5-forest">Пищевой баланс набора (БЖУ)</div>
            <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-x5-sage">
              <div className="bg-x5-forest" style={{ width: `${proteinPct}%` }} title="Белки" />
              <div className="bg-x5-lime-bright" style={{ width: `${fatPct}%` }} title="Жиры" />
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
                Защита от «скрытого голода» (норма Роспотребнадзора)
              </div>
              <div className="mt-1 text-x5-muted tabular-nums">
                В этом наборе{' '}
                <span className="font-semibold text-x5-green-deep">
                  {basket.proteinPerPersonDayG} г белка в день
                </span>{' '}
                ({basket.proteinNormPercent}% суточной нормы) против ~
                {basket.baselineGrainOnlyProteinG} г в типовом наборе из одних круп и макарон.
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 border-t border-x5-border pt-3 text-xs text-x5-muted">
              <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-x5-green" strokeWidth={1.8} />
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
            {restrictions.length > 0 && (
              <span className="text-xs text-x5-lilac">
                Исключено: {restrictions.map((r) => TAG_LABELS[r].toLowerCase()).join(', ')}
              </span>
            )}
          </div>

          <div className="divide-y divide-x5-border">
            {basket.lines.map((line) => (
              <div
                key={line.product.id}
                className="flex items-center justify-between gap-4 px-6 py-3.5 text-sm hover:bg-x5-sage/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-x5-forest">{line.product.name}</div>
                  <div className="mt-0.5 text-xs text-x5-muted tabular-nums">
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
  );
}
