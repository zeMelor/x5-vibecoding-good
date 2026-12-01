import { describe, expect, it } from 'vitest';
import {
  buildKindnessA4Model,
  buildKindnessShoppingText,
  buildRouteA4Model,
  formatUnitRu,
} from '../printFormatters';
import { buildKindnessBasket } from '../../algorithms/kindnessCalc';
import { runFoodsharingDispatch } from '../../algorithms/routing';
import {
  formatNum,
  INITIAL_BATCH_ITEMS,
  INITIAL_FAMILIES,
  INITIAL_STORES,
  INITIAL_VOLUNTEERS,
  pluralize,
  pluralizeAddresses,
  pluralizeFamilies,
  pluralizePoints,
  pluralizeRoutes,
  pluralizeTrips,
} from '../../data/mockData';

describe('Русское форматирование чисел и склонений (mockData + printFormatters)', () => {
  it('formatNum форматирует дробные числа с русской запятой без лишних нулей', () => {
    expect(formatNum(12.5)).toBe('12,5');
    expect(formatNum(10.0)).toBe('10');
    expect(formatNum(3.1415, 2)).toBe('3,14');
  });

  it('pluralize правильно склоняет 1, 2–4, 5–20, 21, 22, 111–114', () => {
    expect(pluralize(1, 'балл', 'балла', 'баллов')).toBe('1 балл');
    expect(pluralize(2, 'балл', 'балла', 'баллов')).toBe('2 балла');
    expect(pluralize(5, 'балл', 'балла', 'баллов')).toBe('5 баллов');
    expect(pluralize(11, 'балл', 'балла', 'баллов')).toBe('11 баллов');
    expect(pluralize(14, 'балл', 'балла', 'баллов')).toBe('14 баллов');
    expect(pluralize(21, 'балл', 'балла', 'баллов')).toBe('21 балл');
    expect(pluralize(23, 'балл', 'балла', 'баллов')).toBe('23 балла');
    expect(pluralize(112, 'балл', 'балла', 'баллов')).toBe('112 баллов');
  });

  it('вспомогательные хелперы склоняют семьи, рейсы, адреса, доставки и баллы', () => {
    expect(pluralizeFamilies(1)).toBe('1 семья');
    expect(pluralizeFamilies(3, true)).toBe('3 СЕМЬИ');
    expect(pluralizeRoutes(4)).toBe('4 рейса');
    expect(pluralizeAddresses(5)).toBe('5 адресов');
    expect(pluralizeTrips(2)).toBe('2 доставки');
    expect(pluralizePoints(319)).toBe('319 баллов');
  });

  it('formatUnitRu склоняет сетки, пачки, упаковки, бутылки и штуки', () => {
    expect(formatUnitRu(1, 'сет')).toBe('1 сетка');
    expect(formatUnitRu(2, 'сет')).toBe('2 сетки');
    expect(formatUnitRu(5, 'сет')).toBe('5 сеток');
    expect(formatUnitRu(1, 'пач')).toBe('1 пачка');
    expect(formatUnitRu(3, 'пач')).toBe('3 пачки');
    expect(formatUnitRu(2, 'уп')).toBe('2 упаковки');
    expect(formatUnitRu(1, 'бут')).toBe('1 бутылка');
    expect(formatUnitRu(6, 'шт')).toBe('6 шт.');
    expect(formatUnitRu(4, 'кг')).toBe('4 кг');
  });
});

describe('buildKindnessShoppingText & buildKindnessA4Model (Печатный A4 лист Корзины доброты)', () => {
  it('buildKindnessShoppingText включает шаблон, бюджет, ограничения, режим без плиты и белок', () => {
    const basket = buildKindnessBasket(1500, 1, ['sugar'], { noStove: true });
    const text = buildKindnessShoppingText(basket, {
      budgetRub: 1500,
      familyMembers: 1,
      restrictions: ['sugar'],
      noStove: true,
      recipientLabel: 'Пенсионер',
    });

    expect(text).toContain('Пенсионер');
    expect(text).toContain('без: сахар');
    expect(text).toContain('без плиты');
    expect(text).toContain('г белка/день');
    expect(text.split('\n').length).toBe(basket.lines.length + 2);
  });

  it('buildKindnessA4Model формирует чистую структуру A4 с нормой МР 2.3.1.0253-21 и нумерацией строк', () => {
    const basket = buildKindnessBasket(2500, 3, ['gluten'], { noStove: false });
    const model = buildKindnessA4Model(basket, {
      budgetRub: 2500,
      familyMembers: 3,
      restrictions: ['gluten'],
      noStove: false,
      recipientLabel: 'Семья 2+1',
      date: new Date('2026-12-01T12:00:00Z'),
    });

    expect(model.title).toContain('Корзины доброты');
    expect(model.recipientSummary).toContain('Семья 2+1');
    expect(model.constraintsLabel).toContain('глютен');
    expect(model.proteinNormLabel).toContain('МР 2.3.1.0253-21');
    expect(model.rows).toHaveLength(basket.lines.length);
    expect(model.rows[0].index).toBe(1);
    expect(model.rows[model.rows.length - 1].index).toBe(basket.lines.length);
  });

  it('buildKindnessA4Model корректно отображает отсутствие ограничений по умолчанию', () => {
    const basket = buildKindnessBasket(2000, 2, []);
    const model = buildKindnessA4Model(basket, {
      budgetRub: 2000,
      familyMembers: 2,
      restrictions: [],
      noStove: false,
    });

    expect(model.constraintsLabel).toMatch(/без ограничений/i);
    expect(model.recipientSummary).toContain('2 человека');
  });

  it('buildKindnessA4Model отражает бытовое ограничение noStove на печатном листе', () => {
    const basket = buildKindnessBasket(1500, 1, [], { noStove: true });
    const model = buildKindnessA4Model(basket, {
      budgetRub: 1500,
      familyMembers: 1,
      restrictions: [],
      noStove: true,
    });

    expect(model.constraintsLabel).toMatch(/нет плиты/i);
  });
});

describe('buildRouteA4Model (Печатный A4 маршрутный лист волонтёра и АПП)', () => {
  const summary = runFoodsharingDispatch(
    INITIAL_BATCH_ITEMS,
    INITIAL_STORES,
    INITIAL_FAMILIES,
    INITIAL_VOLUNTEERS
  );

  it('формирует номер акта АПП, код выдачи X5-842 и реквизиты площадки-донора', () => {
    const route = summary.routes[0];
    const model = buildRouteA4Model(route, new Date('2026-12-01T15:30:00Z'));

    expect(model.docNumber).toBe(`АПП-${route.store.id.toUpperCase()}-2026`);
    expect(model.checkoutCode).toBe('X5-842');
    expect(model.storeName).toBe(route.store.name);
    expect(model.volunteerName).toBe(route.volunteer.name);
  });

  it('содержит все остановки семей по порядку с составом, весом и Ясным рецептом Food.ru', () => {
    const route = summary.routes[0];
    const model = buildRouteA4Model(route, new Date('2026-12-01T15:30:00Z'));

    expect(model.stops).toHaveLength(route.baskets.length);
    model.stops.forEach((stop, i) => {
      expect(stop.stepNumber).toBe(i + 1);
      expect(stop.itemsSummary.length).toBeGreaterThan(0);
      expect(stop.recipeTitle.length).toBeGreaterThan(3);
      expect(stop.recipeSteps.length).toBeGreaterThan(10);
    });
  });

  it('явно указывает требование термокороба для молочных маршрутов и обычный режим для сухих', () => {
    const coldRoute = summary.routes.find((r) => r.requiresColdChain);
    const dryRoute = summary.routes.find((r) => !r.requiresColdChain);

    expect(coldRoute).toBeDefined();
    expect(dryRoute).toBeDefined();

    expect(buildRouteA4Model(coldRoute!).coldChainLabel).toMatch(/термокороб/i);
    expect(buildRouteA4Model(dryRoute!).coldChainLabel).toMatch(/обычный режим/i);
  });

  it('включает диетические и бытовые пометки получателя в печатную таблицу остановок', () => {
    const routeWithConstrained = summary.routes.find((r) =>
      r.baskets.some(
        (b) => b.family.restrictions.length > 0 || (b.family.householdConstraints?.length ?? 0) > 0
      )
    )!;
    const model = buildRouteA4Model(routeWithConstrained);
    expect(model.stops.some((s) => s.dietAndHousehold !== 'Стандартный набор')).toBe(true);
  });
});
