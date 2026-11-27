import { DispatchWeights, FamilyProfile, FoodBatchItem, Store, Volunteer } from '../types';

export const DEFAULT_DISPATCH_WEIGHTS: DispatchWeights = {
  urgency: 2.2,
  fairness: 1.4,
  diversity: 1.3,
  distance: 0.2,
};

/** Форматирование чисел по-русски (с запятой, без лишних нулей) */
export function formatNum(value: number, maxFractionDigits = 1): string {
  return value.toLocaleString('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  });
}

export function pluralize(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  let word = many;
  if (abs < 11 || abs > 19) {
    if (last === 1) word = one;
    else if (last >= 2 && last <= 4) word = few;
  }
  return `${count} ${word}`;
}

export function pluralizeFamilies(count: number, upper = false): string {
  const res = pluralize(count, 'семья', 'семьи', 'семей');
  return upper ? res.toUpperCase() : res;
}

export function pluralizeRoutes(count: number): string {
  return pluralize(count, 'рейс', 'рейса', 'рейсов');
}

export function pluralizeAddresses(count: number): string {
  return pluralize(count, 'адрес', 'адреса', 'адресов');
}

export function pluralizeTrips(count: number): string {
  return pluralize(count, 'доставка', 'доставки', 'доставок');
}

export function pluralizePoints(count: number): string {
  return pluralize(count, 'балл', 'балла', 'баллов');
}

export const CATEGORY_LABELS: Record<string, string> = {
  bread: 'Хлеб и выпечка',
  produce: 'Овощи и фрукты',
  grocery: 'Бакалея и крупы',
  dairy: 'Молочные продукты',
  sweet: 'Сладкая выпечка',
};

export const TAG_LABELS: Record<string, string> = {
  sugar: 'Сахар',
  lactose: 'Лактоза',
  gluten: 'Глютен',
  nuts: 'Орехи',
};

export const HOUSEHOLD_LABELS: Record<string, string> = {
  no_fridge: 'Нет холодильника',
  no_stove: 'Нет плиты (только чайник)',
};

export const TRANSPORT_LABELS: Record<string, string> = {
  walk: 'Пеший',
  bike: 'Велосипед',
  car: 'На машине',
};

export const INITIAL_STORES: Store[] = [
  {
    id: 'store-1',
    name: 'Пятёрочка на Ленина',
    chain: 'Пятёрочка',
    address: 'ул. Ленина, 42',
    coords: { lat: 55.7612, lon: 37.6185 },
    hasColdChain: false,
  },
  {
    id: 'store-2',
    name: 'Перекрёсток на пр-те Мира',
    chain: 'Перекрёсток',
    address: 'пр-т Мира, 89',
    coords: { lat: 55.7745, lon: 37.6332 },
    hasColdChain: true,
  },
  {
    id: 'store-3',
    name: 'Даркстор X5 на Садовой',
    chain: 'Даркстор X5',
    address: 'ул. Садовая, 15, корп. 2',
    coords: { lat: 55.7488, lon: 37.6015 },
    hasColdChain: true,
  },
  {
    id: 'store-4',
    name: 'Чижик на Покровке',
    chain: 'Чижик',
    address: 'ул. Покровка, 28',
    coords: { lat: 55.7589, lon: 37.6491 },
    hasColdChain: false,
  },
];

export const INITIAL_BATCH_ITEMS: FoodBatchItem[] = [
  {
    id: 'item-1',
    storeId: 'store-1',
    name: 'Батон нарезной свежий',
    category: 'bread',
    quantity: 12,
    unit: 'шт',
    weightKgPerUnit: 0.4,
    ttlHours: 3.5,
    tags: ['gluten'],
  },
  {
    id: 'item-2',
    storeId: 'store-1',
    name: 'Яблоки сезонные',
    category: 'produce',
    quantity: 10,
    unit: 'кг',
    weightKgPerUnit: 1.0,
    ttlHours: 14,
    tags: [],
  },
  {
    id: 'item-3',
    storeId: 'store-1',
    name: 'Гречка ядрица, 800 г',
    category: 'grocery',
    quantity: 11,
    unit: 'пач',
    weightKgPerUnit: 0.8,
    ttlHours: 48,
    tags: [],
  },
  {
    id: 'item-4',
    storeId: 'store-1',
    name: 'Томаты сливовидные',
    category: 'produce',
    quantity: 6,
    unit: 'кг',
    weightKgPerUnit: 1.0,
    ttlHours: 3.2,
    tags: [],
  },
  {
    id: 'item-5',
    storeId: 'store-2',
    name: 'Хлеб ржаной цельнозерновой',
    category: 'bread',
    quantity: 10,
    unit: 'шт',
    weightKgPerUnit: 0.45,
    ttlHours: 5.5,
    tags: ['gluten'],
  },
  {
    id: 'item-6',
    storeId: 'store-2',
    name: 'Бананы спелые',
    category: 'produce',
    quantity: 9,
    unit: 'кг',
    weightKgPerUnit: 1.0,
    ttlHours: 6.0,
    tags: [],
  },
  {
    id: 'item-7',
    storeId: 'store-2',
    name: 'Булочки с корицей и орехами',
    category: 'sweet',
    quantity: 8,
    unit: 'шт',
    weightKgPerUnit: 0.25,
    ttlHours: 2.8,
    tags: ['gluten', 'sugar', 'nuts'],
  },
  {
    id: 'item-8',
    storeId: 'store-2',
    name: 'Творог 5%, 200 г',
    category: 'dairy',
    quantity: 12,
    unit: 'пач',
    weightKgPerUnit: 0.2,
    ttlHours: 5.0,
    tags: ['lactose'],
  },
  {
    id: 'item-9',
    storeId: 'store-3',
    name: 'Картофель мытый, сетка 2 кг',
    category: 'produce',
    quantity: 7,
    unit: 'сет',
    weightKgPerUnit: 2.0,
    ttlHours: 24,
    tags: [],
  },
  {
    id: 'item-10',
    storeId: 'store-3',
    name: 'Овсяные хлопья, 500 г',
    category: 'grocery',
    quantity: 10,
    unit: 'пач',
    weightKgPerUnit: 0.5,
    ttlHours: 72,
    tags: ['gluten'],
  },
  {
    id: 'item-11',
    storeId: 'store-3',
    name: 'Йогурт натуральный без сахара',
    category: 'dairy',
    quantity: 9,
    unit: 'шт',
    weightKgPerUnit: 0.35,
    ttlHours: 3.8,
    tags: ['lactose'],
  },
  {
    id: 'item-12',
    storeId: 'store-4',
    name: 'Морковь свежая',
    category: 'produce',
    quantity: 7,
    unit: 'кг',
    weightKgPerUnit: 1.0,
    ttlHours: 18,
    tags: [],
  },
  {
    id: 'item-13',
    storeId: 'store-4',
    name: 'Рис круглозёрный, 800 г',
    category: 'grocery',
    quantity: 8,
    unit: 'пач',
    weightKgPerUnit: 0.8,
    ttlHours: 72,
    tags: [],
  },
];

export const RUSH_HOUR_EXTRA_ITEMS: FoodBatchItem[] = [
  {
    id: 'rush-1',
    storeId: 'store-1',
    name: 'Багет французский',
    category: 'bread',
    quantity: 14,
    unit: 'шт',
    weightKgPerUnit: 0.35,
    ttlHours: 2.4,
    tags: ['gluten'],
  },
  {
    id: 'rush-2',
    storeId: 'store-1',
    name: 'Картофель молодой',
    category: 'produce',
    quantity: 12,
    unit: 'кг',
    weightKgPerUnit: 1.0,
    ttlHours: 9,
    tags: [],
  },
  {
    id: 'rush-3',
    storeId: 'store-1',
    name: 'Сырое филе курицы',
    category: 'grocery',
    quantity: 4,
    unit: 'кг',
    weightKgPerUnit: 1.0,
    ttlHours: 4,
    tags: [],
  },
  {
    id: 'rush-4',
    storeId: 'store-2',
    name: 'Груши Конференц',
    category: 'produce',
    quantity: 10,
    unit: 'кг',
    weightKgPerUnit: 1.0,
    ttlHours: 5.5,
    tags: [],
  },
  {
    id: 'rush-5',
    storeId: 'store-4',
    name: 'Гречка ядрица, 800 г',
    category: 'grocery',
    quantity: 10,
    unit: 'пач',
    weightKgPerUnit: 0.8,
    ttlHours: 36,
    tags: [],
  },
];

export const INITIAL_FAMILIES: FamilyProfile[] = [
  {
    id: 'fam-01',
    label: 'Многодетная семья, Тверской р-н',
    district: 'Тверской р-н',
    coords: { lat: 55.7705, lon: 37.6062 },
    membersCount: 5,
    hasChildren: true,
    isElderly: false,
    restrictions: ['nuts'],
    restrictionNotes: 'Аллергия на орехи у ребёнка',
    daysSinceLastHelp: 11,
  },
  {
    id: 'fam-02',
    label: 'Пенсионер, Тверская-Ямская',
    district: 'Центральный р-н',
    coords: { lat: 55.7538, lon: 37.6284 },
    membersCount: 1,
    hasChildren: false,
    isElderly: true,
    restrictions: ['sugar'],
    restrictionNotes: 'Диабет 2 типа — без сахара и сладкой выпечки',
    daysSinceLastHelp: 14,
  },
  {
    id: 'fam-03',
    label: 'Мама с двумя детьми, Мещанский р-н',
    district: 'Мещанский р-н',
    coords: { lat: 55.7824, lon: 37.6245 },
    membersCount: 3,
    hasChildren: true,
    isElderly: false,
    restrictions: [],
    restrictionNotes: 'Без ограничений',
    daysSinceLastHelp: 8,
  },
  {
    id: 'fam-04',
    label: 'Пожилая пара, Красносельский р-н',
    district: 'Красносельский р-н',
    coords: { lat: 55.7688, lon: 37.6458 },
    membersCount: 2,
    hasChildren: false,
    isElderly: true,
    restrictions: ['lactose'],
    restrictionNotes: 'Непереносимость лактозы',
    daysSinceLastHelp: 12,
  },
  {
    id: 'fam-05',
    label: 'Семья с особенным ребёнком, Хамовники',
    district: 'Хамовники',
    coords: { lat: 55.7418, lon: 37.5905 },
    membersCount: 4,
    hasChildren: true,
    isElderly: false,
    restrictions: ['gluten'],
    restrictionNotes: 'Безглютеновая диета (целиакия)',
    daysSinceLastHelp: 13,
  },
  {
    id: 'fam-06',
    label: 'Пенсионер, Арбат',
    district: 'Арбат',
    coords: { lat: 55.7542, lon: 37.5932 },
    membersCount: 1,
    hasChildren: false,
    isElderly: true,
    restrictions: ['sugar'],
    restrictionNotes: 'Без сладкого',
    householdConstraints: ['no_fridge'],
    daysSinceLastHelp: 9,
  },
  {
    id: 'fam-07',
    label: 'Семья с ребёнком, Басманный р-н',
    district: 'Басманный р-н',
    coords: { lat: 55.7638, lon: 37.6612 },
    membersCount: 3,
    hasChildren: true,
    isElderly: false,
    restrictions: [],
    restrictionNotes: 'Без ограничений',
    daysSinceLastHelp: 7,
  },
  {
    id: 'fam-08',
    label: 'Пожилая пара, Таганский р-н',
    district: 'Таганский р-н',
    coords: { lat: 55.7495, lon: 37.6512 },
    membersCount: 2,
    hasChildren: false,
    isElderly: true,
    restrictions: [],
    restrictionNotes: 'Без ограничений',
    daysSinceLastHelp: 10,
  },
  {
    id: 'fam-09',
    label: 'Семья с двумя детьми, Пресненский р-н',
    district: 'Пресненский р-н',
    coords: { lat: 55.7642, lon: 37.6038 },
    membersCount: 4,
    hasChildren: true,
    isElderly: false,
    restrictions: [],
    restrictionNotes: 'Без ограничений',
    daysSinceLastHelp: 6,
  },
  {
    id: 'fam-10',
    label: 'Пожилая пара, Якиманка',
    district: 'Якиманка',
    coords: { lat: 55.7448, lon: 37.6145 },
    membersCount: 2,
    hasChildren: false,
    isElderly: true,
    restrictions: ['lactose'],
    restrictionNotes: 'Без молочных продуктов',
    daysSinceLastHelp: 12,
  },
  {
    id: 'fam-11',
    label: 'Мама с малышом, Марьина Роща',
    district: 'Марьина Роща',
    coords: { lat: 55.7815, lon: 37.6425 },
    membersCount: 2,
    hasChildren: true,
    isElderly: false,
    restrictions: ['nuts'],
    restrictionNotes: 'Исключить орехи',
    daysSinceLastHelp: 10,
  },
  {
    id: 'fam-12',
    label: 'Пенсионер, Китай-город',
    district: 'Китай-город',
    coords: { lat: 55.7565, lon: 37.6382 },
    membersCount: 1,
    hasChildren: false,
    isElderly: true,
    restrictions: [],
    restrictionNotes: 'Без ограничений',
    householdConstraints: ['no_stove'],
    daysSinceLastHelp: 11,
  },
];

export const INITIAL_VOLUNTEERS: Volunteer[] = [
  {
    id: 'vol-1',
    name: 'Алексей Морозов',
    organization: 'Корп. волонтёр X5',
    transport: 'car',
    hasThermoBox: true,
    maxCapacityKg: 36,
    speedKmh: 26,
    availableMinutes: 95,
    coords: { lat: 55.7625, lon: 37.6145 },
    x5ClubPoints: 1420,
    completedTrips: 14,
    level: '14 доставок',
  },
  {
    id: 'vol-2',
    name: 'Мария Ковалёва',
    organization: 'АНО «Фудшеринг»',
    transport: 'bike',
    hasThermoBox: true,
    maxCapacityKg: 16,
    speedKmh: 14,
    availableMinutes: 80,
    coords: { lat: 55.7728, lon: 37.6305 },
    x5ClubPoints: 860,
    completedTrips: 9,
    level: '9 доставок',
  },
  {
    id: 'vol-3',
    name: 'Дмитрий Соколов',
    organization: 'Банк еды «Русь»',
    transport: 'car',
    hasThermoBox: true,
    maxCapacityKg: 38,
    speedKmh: 25,
    availableMinutes: 90,
    coords: { lat: 55.7475, lon: 37.6052 },
    x5ClubPoints: 610,
    completedTrips: 6,
    level: '6 доставок',
  },
  {
    id: 'vol-4',
    name: 'Елена Волкова',
    organization: 'Корп. волонтёр X5',
    transport: 'bike',
    hasThermoBox: false,
    maxCapacityKg: 15,
    speedKmh: 13.5,
    availableMinutes: 75,
    coords: { lat: 55.7595, lon: 37.6472 },
    x5ClubPoints: 340,
    completedTrips: 4,
    level: '4 доставки',
  },
  {
    id: 'vol-5',
    name: 'Игорь Петров',
    organization: 'Банк еды «Русь»',
    transport: 'car',
    hasThermoBox: true,
    maxCapacityKg: 32,
    speedKmh: 24,
    availableMinutes: 85,
    coords: { lat: 55.7662, lon: 37.6248 },
    x5ClubPoints: 510,
    completedTrips: 5,
    level: '5 доставок',
  },
  {
    id: 'vol-6',
    name: 'Ольга Титова',
    organization: 'АНО «Фудшеринг»',
    transport: 'walk',
    hasThermoBox: false,
    maxCapacityKg: 9,
    speedKmh: 4.8,
    availableMinutes: 65,
    coords: { lat: 55.7755, lon: 37.6378 },
    x5ClubPoints: 290,
    completedTrips: 3,
    level: '3 доставки',
  },
];

export const DEMO_INVOICE_PRESETS = [
  {
    label: 'Пятёрочка на Ленина (с проверкой молока)',
    storeId: 'store-1',
    text: 'Пятёрочка на Ленина: 6 батонов до 3ч, 4 кг помидоров до 10ч, 5 пачек гречки 800г до 48ч, 3 л молока до 4ч, 2 кг сырой курицы до 5ч',
  },
  {
    label: 'Перекрёсток на пр-те Мира',
    storeId: 'store-2',
    text: 'Перекрёсток на пр-те Мира: 8 круассанов с орехами до 2.5ч, 5 кг груш до 12ч, 6 пачек макарон 500г до 72ч, 2 бутылки вина до 99ч',
  },
  {
    label: 'Даркстор на Садовой (с термозоной)',
    storeId: 'store-3',
    text: 'Даркстор на Садовой: 5 кг огурцов до 8ч, 6 пачек риса 800г до 60ч, 4 шт кефира 1л до 3ч, 3 шт просроченный йогурт до 0ч',
  },
];
