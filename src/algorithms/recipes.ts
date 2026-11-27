import { AllocatedItem, ClearRecipeCard, FamilyProfile } from '../types';
import { TAG_LABELS } from '../data/mockData';

/**
 * Генератор памятки «Ясные рецепты» (Фонд «Выручаем» × Food.ru):
 * подбирает простой 3-шаговый рецепт из продуктов корзины с учётом диеты и бытовых условий (no_stove).
 */
export function buildClearRecipe(
  allocated: AllocatedItem[],
  family: FamilyProfile
): ClearRecipeCard {
  const names = allocated.map((a) => a.item.name.toLowerCase()).join(' ');
  const noStove = family.householdConstraints?.includes('no_stove') ?? false;
  const noLactose = family.restrictions.includes('lactose');
  const noGluten = family.restrictions.includes('gluten');

  const safeNote =
    family.restrictions.length > 0
      ? `Без ${family.restrictions.map((r) => TAG_LABELS[r].toLowerCase()).join(', ')}`
      : 'Простой пошаговый рецепт';

  // Если нет плиты — только рецепты без варки и духовки
  if (noStove) {
    if (/морков|яблок|помидор|томат|огурц/.test(names)) {
      const stepsList = [
        'Помойте свежие овощи или фрукты и нарежьте удобными кусочками.',
        'Если в наборе есть хлеб — сделайте простые бутерброды без подогрева.',
        'Подавайте сразу, остаток уберите в прохладное место.',
      ];
      return {
        title: 'Свежий перекус без готовки на плите',
        steps: stepsList.join(' '),
        stepsList,
        prepMinutes: 5,
        safeNote: `${safeNote} · без плиты`,
      };
    }
    const stepsList = [
      'Откройте готовые к употреблению продукты из набора.',
      'Сначала используйте позиции с самым коротким сроком годности.',
      'Овсяные хлопья при желании можно залить кипятком из чайника на 7 минут.',
    ];
    return {
      title: 'Быстрый завтрак без плиты (на кипятке)',
      steps: stepsList.join(' '),
      stepsList,
      prepMinutes: 7,
      safeNote: `${safeNote} · только чайник`,
    };
  }

  if (/гречк/.test(names) && /томат|помидор/.test(names)) {
    const stepsList = [
      'Промойте гречку и варите 15 минут в воде в пропорции 1 к 2.',
      'Нарежьте томаты кубиком и слегка потушите на сковороде 4 минуты.',
      'Смешайте гречку с томатами — получится сытный тёплый гарнир.',
    ];
    return {
      title: 'Гречка с тушёными томатами',
      steps: stepsList.join(' '),
      stepsList,
      prepMinutes: 20,
      safeNote,
    };
  }

  if (/гречк/.test(names) && /яблок/.test(names)) {
    const stepsList = [
      'Отварите промытую гречку на тихом огне 15 минут.',
      'Нарежьте яблоки дольками и припустите с ложкой воды 5 минут.',
      'Выложите тёплые яблоки поверх каши и подавайте к столу.',
    ];
    return {
      title: 'Тёплая гречневая каша с яблоками',
      steps: stepsList.join(' '),
      stepsList,
      prepMinutes: 20,
      safeNote,
    };
  }

  if (/картофел/.test(names) && /йогурт/.test(names) && !noLactose) {
    const stepsList = [
      'Отварите мытый картофель дольками 18 минут до мягкости.',
      'Добавьте к натуральному йогурту щепотку соли или зелени — получится лёгкий соус.',
      'Подавайте горячий картофель с прохладным йогуртовым соусом.',
    ];
    return {
      title: 'Отварной картофель с йогуртовым соусом',
      steps: stepsList.join(' '),
      stepsList,
      prepMinutes: 22,
      safeNote,
    };
  }

  if (/картофел/.test(names) && /овсян/.test(names)) {
    const stepsList = [
      'Нарежьте картофель крупными дольками и запекайте 25 минут или отварите 18 минут.',
      'Овсяные хлопья используйте на утреннюю кашу (10 минут на воде).',
      'Подавайте блюда тёплыми, разделив набор на 2–3 приёма пищи.',
    ];
    return {
      title: 'Картофель дольками на ужин и овсянка на завтрак',
      steps: stepsList.join(' '),
      stepsList,
      prepMinutes: 25,
      safeNote,
    };
  }

  if (/рис/.test(names) && /морков/.test(names)) {
    const stepsList = [
      'Натрите свежую морковь и потомите на сковороде 5 минут.',
      'Добавьте промытый рис и горячую воду в пропорции 1 к 2.',
      'Томите под крышкой 18 минут на слабом огне, не перемешивая.',
    ];
    return {
      title: 'Домашний овощной плов с морковью',
      steps: stepsList.join(' '),
      stepsList,
      prepMinutes: 25,
      safeNote,
    };
  }

  if (/банан/.test(names) && /творог|йогурт/.test(names) && !noLactose) {
    const stepsList = [
      'Разомните спелый банан вилкой до мягкого пюре.',
      'Соедините с творогом или йогуртом и перемешайте до однородности.',
      'Подавайте сразу — натуральной сладости банана достаточно без сахара.',
    ];
    return {
      title: 'Творожно-банановый завтрак без сахара',
      steps: stepsList.join(' '),
      stepsList,
      prepMinutes: 5,
      safeNote,
    };
  }

  if (/батон|хлеб|багет/.test(names) && /яблок|банан|груш/.test(names) && !noGluten) {
    const stepsList = [
      'Подсушите ломтики хлеба на сухой сковороде по 1–2 минуты с каждой стороны.',
      'Нарежьте фрукты тонкими дольками и слегка прогрейте 3 минуты.',
      'Выложите фрукты на тёплые тосты и подавайте к чаю.',
    ];
    return {
      title: 'Тёплые тосты с фруктами к чаю',
      steps: stepsList.join(' '),
      stepsList,
      prepMinutes: 10,
      safeNote,
    };
  }

  const stepsList = [
    'В первую очередь используйте свежие позиции с самым коротким сроком.',
    'Крупы и овощи отварите или потушите 15–20 минут на тихом огне.',
    'Распределите продукты на несколько приёмов пищи.',
  ];
  return {
    title: 'Простой домашний ужин из набора',
    steps: stepsList.join(' '),
    stepsList,
    prepMinutes: 20,
    safeNote,
  };
}
