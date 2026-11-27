export type StoreChain = 'Пятёрочка' | 'Перекрёсток' | 'Чижик' | 'Даркстор X5';

export type FoodCategory =
  | 'bread'      // Хлеб и выпечка
  | 'produce'    // Овощи и фрукты
  | 'grocery'    // Бакалея и крупы
  | 'dairy'      // Молочная продукция
  | 'sweet';     // Сладкая выпечка / десерты

export type DietaryTag = 'sugar' | 'lactose' | 'gluten' | 'nuts';

export type HouseholdConstraint = 'no_fridge' | 'no_stove';

export type TransportType = 'walk' | 'bike' | 'car';

export type VolunteerOrg =
  | 'Корп. волонтёр X5'
  | 'Банк еды «Русь»'
  | 'АНО «Фудшеринг»';

export interface Coordinates {
  lat: number;
  lon: number;
}

export interface DispatchWeights {
  urgency: number;    // Приоритет скоропорта (1/TTL)
  fairness: number;   // Приоритет семей, давно не получавших помощь
  diversity: number;  // Баланс категорий в корзине
  distance: number;   // Штраф за расстояние от магазина
}

export interface LlmConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface Store {
  id: string;
  name: string;
  chain: StoreChain;
  address: string;
  coords: Coordinates;
  /** Наличие выделенной термозоны / холодовой цепи для передачи молочки по регламенту X5 */
  hasColdChain: boolean;
}

export interface FoodBatchItem {
  id: string;
  storeId: string;
  name: string;
  category: FoodCategory;
  quantity: number;
  unit: string;
  weightKgPerUnit: number;
  ttlHours: number; // сколько часов осталось до конца срока
  tags: DietaryTag[];
  /** Отфильтровано регламентом безопасности фудшеринга X5 */
  rejectedReason?: string;
}

export interface FamilyProfile {
  id: string;
  label: string; // обезличенный идентификатор, например "Семья #104 (мкр. Центр)"
  district: string;
  coords: Coordinates;
  membersCount: number;
  hasChildren: boolean;
  isElderly: boolean;
  restrictions: DietaryTag[];
  restrictionNotes: string;
  /** Бытовые ограничения получателя (например, нет холодильника или плиты) */
  householdConstraints?: HouseholdConstraint[];
  daysSinceLastHelp: number;
}

export interface Volunteer {
  id: string;
  name: string;
  organization: VolunteerOrg;
  transport: TransportType;
  hasThermoBox: boolean;
  maxCapacityKg: number;
  speedKmh: number;
  availableMinutes: number;
  coords: Coordinates;
  x5ClubPoints: number;
  completedTrips: number;
  level: string;
}

export interface AllocatedItem {
  item: FoodBatchItem;
  allocatedUnits: number;
  allocatedWeightKg: number;
}

export interface ClearRecipeCard {
  title: string;
  steps: string;
  stepsList: string[];
  prepMinutes: number;
  safeNote: string;
}

export interface FamilyBasket {
  id: string;
  family: FamilyProfile;
  store: Store;
  items: AllocatedItem[];
  totalWeightKg: number;
  daysCovered: number;
  minTtlHours: number;
  diversityScore: number; // 0..100
  aiExplanation: string;
  clearRecipe: ClearRecipeCard;
}

export interface DigitalCertificateSuggestion {
  family: FamilyProfile;
  recommendedAmountRub: number;
  reason: string;
  validChains: ('Пятёрочка' | 'Перекрёсток')[];
}

export interface RouteStop {
  type: 'volunteer_start' | 'store' | 'family';
  id: string;
  label: string;
  coords: Coordinates;
  basket?: FamilyBasket;
  etaMinutes: number;
  distanceFromPrevKm: number;
}

export interface VolunteerRoute {
  id: string;
  volunteer: Volunteer;
  store: Store;
  baskets: FamilyBasket[];
  stops: RouteStop[];
  naiveStops: RouteStop[];
  totalWeightKg: number;
  totalDistanceKm: number;
  totalDurationMinutes: number;
  naiveDistanceKm: number;
  naiveDurationMinutes: number;
  savedDistanceKm: number;
  savedMinutes: number;
  minTtlHours: number;
  requiresColdChain: boolean;
  x5ClubPointsReward: number;
  grechkaEquivalentPacks: number;
  co2SavedKg: number;
  splitIndex?: number;
  splitTotal?: number;
  completed?: boolean;
}

export interface DispatchSummary {
  baskets: FamilyBasket[];
  routes: VolunteerRoute[];
  unallocatedItems: FoodBatchItem[];
  unallocatedKg: number;
  rejectedItems: FoodBatchItem[];
  certificateSuggestions: DigitalCertificateSuggestion[];
  unassignedBasketsCount: number;
  totalAvailableKg: number;
  totalRescuedKg: number;
  rescueRatePercent: number;
  familiesHelped: number;
  totalPersonDays: number;
  totalCo2SavedKg: number;
  totalGrechkaPacks: number;
  totalX5PointsIssued: number;
  estimatedDisposalSavingsRub: number;
  totalSavedMinutes: number;
  naiveTotalDistanceKm: number;
  optimizedTotalDistanceKm: number;
  savedDistanceKm: number;
  avgRouteTimeReductionPercent: number;
  categoryBreakdown: Record<FoodCategory, number>;
}
