import { AllocatedItem, ClearRecipeCard, FamilyProfile } from '../types';
import { TAG_LABELS } from '../data/mockData';

/**
 * Генератор памятки «Ясные рецепты» (отсылка к инклюзивному проекту Фонда «Выручаем» × Food.ru):
 * подбирает простой, доступный рецепт строго из продуктов в корзине с учётом диеты семьи.
 */
export function buildClearRecipe(
  allocated: AllocatedItem[],
  family: FamilyProfile
): ClearRecipeCard {
  const names = allocated.map((a) => a.item.name.toLowerCase()).join(' ');
  const safeNote =
    family.restrictions.length > 0
      ? `Безопасно: без ${family.restrictions.map((r) => TAG_LABELS[r].toLowerCase()).join(', ')}`
      : 'Простой 3-шаговый рецепт (формат «Ясные рецепты» × Food.ru)';

  if (/гречк/.test(names) && /яблок|томат|помидор|морков/.test(names)) {
    return {
      title: 'Рассыпчатая гречка с тушёными овощами/фруктами',
      steps: '1) Промойте гречку и варите 15 мин (1:2 с водой). 2) Нарежьте овощи или яблоки кубиком и припустите 5 мин. 3) Соедините и подавайте тёплой.',
      safeNote,
    };
  }

  if (/картофел/.test(names) && /овсян|йогурт|морков/.test(names)) {
    return {
      title: 'Домашний запечённый картофель с лёгким соусом',
      steps: '1) Нарежьте мытый картофель дольками. 2) Запекайте 25 мин при 190°C или отварите 18 мин. 3) Подавайте с зеленью или натуральной заправкой.',
      safeNote,
    };
  }

  if (/рис/.test(names) && /морков/.test(names)) {
    return {
      title: 'Домашний овощной плов с морковью за 20 минут',
      steps: '1) Натрите морковь и слегка потушите на сковороде. 2) Добавьте промытый рис и горячую воду (1:2). 3) Томите под крышкой 18 мин на тихом огне.',
      safeNote,
    };
  }

  if (/банан/.test(names) && /творог|йогурт/.test(names) && !family.restrictions.includes('lactose')) {
    return {
      title: 'Нежный творожно-банановый завтрак без сахара',
      steps: '1) Разомните спелый банан вилкой в пюре. 2) Смешайте с творогом или йогуртом до однородности. 3) Подавайте сразу — сладость натуральная.',
      safeNote,
    };
  }

  if (/батон|хлеб|багет/.test(names) && /яблок|банан|груш/.test(names) && !family.restrictions.includes('gluten')) {
    return {
      title: 'Тёплые тосты с печёными фруктами к чаю',
      steps: '1) Подсушите ломтики хлеба на сухой сковороде 2 мин. 2) Нарежьте яблоки или груши дольками и прогрейте 4 мин. 3) Выложите фрукты сверху.',
      safeNote,
    };
  }

  const topTwo = allocated
    .slice(0, 2)
    .map((a) => a.item.name.split('(')[0].trim())
    .join(' + ');

  return {
    title: `Простой домашний ужин (${topTwo || 'базовый рацион'})`,
    steps: '1) Сначала используйте продукты с самым коротким сроком годности. 2) Крупы и овощи отварите или потушите 15–20 мин. 3) Разделите на 2–3 приёма пищи.',
    safeNote,
  };
}
