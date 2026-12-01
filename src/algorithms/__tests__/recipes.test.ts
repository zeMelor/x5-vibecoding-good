import { describe, expect, it } from 'vitest';
import { buildClearRecipe } from '../recipes';
import { INITIAL_FAMILIES } from '../../data/mockData';
import { AllocatedItem, FamilyProfile, FoodCategory } from '../../types';

function alloc(name: string, category: FoodCategory = 'grocery'): AllocatedItem {
  return {
    item: {
      id: `id-${name}`,
      storeId: 'store-1',
      name,
      category,
      quantity: 2,
      unit: 'шт',
      weightKgPerUnit: 0.5,
      ttlHours: 12,
      tags: [],
    },
    allocatedUnits: 1,
    allocatedWeightKg: 0.5,
  };
}

const cleanFamily: FamilyProfile = {
  ...INITIAL_FAMILIES[0],
  restrictions: [],
  householdConstraints: [],
};

describe('buildClearRecipe (Ясные рецепты × Food.ru)', () => {
  it('подбирает свежий перекус без плиты, если есть no_stove и свежие овощи/фрукты', () => {
    const fam: FamilyProfile = { ...cleanFamily, householdConstraints: ['no_stove'] };
    const card = buildClearRecipe([alloc('Яблоки сезонные', 'produce')], fam);

    expect(card.title).toMatch(/без готовки/i);
    expect(card.prepMinutes).toBe(5);
    expect(card.safeNote).toMatch(/без плиты/i);
    expect(card.stepsList).toHaveLength(3);
  });

  it('подбирает завтрак на кипятке, если есть no_stove и нет свежих овощей/фруктов', () => {
    const fam: FamilyProfile = { ...cleanFamily, householdConstraints: ['no_stove'] };
    const card = buildClearRecipe([alloc('Овсяные хлопья', 'grocery')], fam);

    expect(card.title).toMatch(/кипятк/i);
    expect(card.prepMinutes).toBe(7);
    expect(card.safeNote).toMatch(/чайник/i);
  });

  it('подбирает «Гречка с тушёными томатами» при наличии гречки и томатов', () => {
    const card = buildClearRecipe(
      [alloc('Гречка ядрица'), alloc('Помидоры сливовидные', 'produce')],
      cleanFamily
    );
    expect(card.title).toMatch(/гречка с тушёными томатами/i);
    expect(card.prepMinutes).toBe(20);
  });

  it('подбирает «Тёплая гречневая каша с яблоками» при наличии гречки и яблок', () => {
    const card = buildClearRecipe(
      [alloc('Гречка ядрица'), alloc('Яблоки зелёные', 'produce')],
      cleanFamily
    );
    expect(card.title).toMatch(/гречневая каша с яблоками/i);
  });

  it('подбирает картофель с йогуртовым соусом, если нет запрета на лактозу', () => {
    const card = buildClearRecipe(
      [alloc('Картофель мытый', 'produce'), alloc('Йогурт натуральный', 'dairy')],
      cleanFamily
    );
    expect(card.title).toMatch(/йогуртовым соусом/i);
  });

  it('НЕ предлагает йогуртовый соус семье с непереносимостью лактозы', () => {
    const noLactoseFam: FamilyProfile = { ...cleanFamily, restrictions: ['lactose'] };
    const card = buildClearRecipe(
      [alloc('Картофель мытый', 'produce'), alloc('Йогурт натуральный', 'dairy')],
      noLactoseFam
    );
    expect(card.title).not.toMatch(/йогурт/i);
    expect(card.safeNote).toMatch(/лактоза/i);
  });

  it('подбирает картофель + овсянку на ужин и завтрак', () => {
    const card = buildClearRecipe(
      [alloc('Картофель мытый', 'produce'), alloc('Овсяные хлопья', 'grocery')],
      cleanFamily
    );
    expect(card.title).toMatch(/картофель.*овсянка/i);
    expect(card.prepMinutes).toBe(25);
  });

  it('подбирает домашний овощной плов с морковью из риса и моркови', () => {
    const card = buildClearRecipe(
      [alloc('Рис круглозёрный'), alloc('Морковь мытая', 'produce')],
      cleanFamily
    );
    expect(card.title).toMatch(/плов с морковью/i);
  });

  it('подбирает творожно-банановый завтрак без сахара (и пропускает при запрете лактозы)', () => {
    const okCard = buildClearRecipe(
      [alloc('Бананы спелые', 'produce'), alloc('Творог 5%', 'dairy')],
      cleanFamily
    );
    expect(okCard.title).toMatch(/творожно-банановый/i);
    expect(okCard.prepMinutes).toBe(5);

    const noLactose = buildClearRecipe(
      [alloc('Бананы спелые', 'produce'), alloc('Творог 5%', 'dairy')],
      { ...cleanFamily, restrictions: ['lactose'] }
    );
    expect(noLactose.title).not.toMatch(/творож/i);
  });

  it('подбирает тёплые тосты с фруктами (и пропускает при целиакии / без глютена)', () => {
    const okCard = buildClearRecipe(
      [alloc('Батон нарезной', 'bread'), alloc('Груши спелые', 'produce')],
      cleanFamily
    );
    expect(okCard.title).toMatch(/тосты с фруктами/i);

    const noGluten = buildClearRecipe(
      [alloc('Батон нарезной', 'bread'), alloc('Груши спелые', 'produce')],
      { ...cleanFamily, restrictions: ['gluten'] }
    );
    expect(noGluten.title).not.toMatch(/тосты/i);
    expect(noGluten.safeNote).toMatch(/глютен/i);
  });

  it('возвращает универсальный 3-шаговый рецепт для произвольного набора продуктов', () => {
    const card = buildClearRecipe([alloc('Горошек зелёный', 'produce')], cleanFamily);
    expect(card.title).toBe('Простой домашний ужин из набора');
    expect(card.stepsList).toHaveLength(3);
    expect(card.steps).toBe(card.stepsList.join(' '));
  });

  it('перечисляет все диетические ограничения семьи в safeNote', () => {
    const fam: FamilyProfile = { ...cleanFamily, restrictions: ['sugar', 'nuts'] };
    const card = buildClearRecipe([alloc('Гречка', 'grocery')], fam);
    expect(card.safeNote).toMatch(/сахар/i);
    expect(card.safeNote).toMatch(/орехи/i);
  });
});
