import { DietaryTag, FoodBatchItem, FoodCategory, LlmConfig, Store } from '../types';
import { validateFoodSafety } from '../algorithms/packing';
import { parseGs1ChunkToItem } from './gs1Parser';

export interface ParseInvoiceResult {
  items: FoodBatchItem[];
  engine: 'llm' | 'local';
  notice?: string;
}

const VALID_CATEGORIES: FoodCategory[] = ['bread', 'produce', 'grocery', 'dairy', 'sweet'];
const VALID_TAGS: DietaryTag[] = ['sugar', 'lactose', 'gluten', 'nuts'];

export function detectCategoryAndTags(name: string): {
  category: FoodCategory;
  tags: DietaryTag[];
  defaultWeightKg: number;
} {
  const lower = name.toLowerCase();
  const tags: DietaryTag[] = [];

  if (/орех|миндал|фундук|арахис/.test(lower)) tags.push('nuts');
  if (
    !/без\s+сахар/.test(lower) &&
    /сладк|круассан|булочк|торт|пирож|печень|кориц|сахар|вафл|пряник/.test(lower)
  ) {
    tags.push('sugar');
  }

  if (/молок|кефир|творог|йогурт|сметан|сыр(?!о)|ряженк/.test(lower)) {
    tags.push('lactose');
    return { category: 'dairy', tags, defaultWeightKg: 0.5 };
  }
  if (/круассан|булочк|торт|пирож|печень|пряник|вафл/.test(lower)) {
    tags.push('gluten');
    return { category: 'sweet', tags, defaultWeightKg: 0.25 };
  }
  if (/батон|хлеб|лаваш|багет|лепешк/.test(lower)) {
    tags.push('gluten');
    return { category: 'bread', tags, defaultWeightKg: 0.4 };
  }
  if (/яблок|груш|банан|картоф|морков|помидор|огурц|капуст|лук|апельсин|овощ|фрукт|томат/.test(lower)) {
    return { category: 'produce', tags, defaultWeightKg: 1.0 };
  }
  if (/макарон|овсян|мук|вермишел/.test(lower)) {
    tags.push('gluten');
  }
  return { category: 'grocery', tags, defaultWeightKg: 0.8 };
}

/**
 * Локальный детерминированный парсер свободного текста / накладной магазина.
 * Работает мгновенно и оффлайн без API-ключей.
 * Пример входа: "6 батонов до 3ч, 4 кг помидоров до 10ч, 2 кг сырой курицы до 5ч"
 */
export function parseInvoiceText(text: string, storeId: string, store?: Store): FoodBatchItem[] {
  const cleaned = text.replace(/^[^:(\n]+:\s*/, '');
  // Не режем по десятичной запятой между цифрами (например, «до 3,5ч» или «1,5 кг»)
  const chunks = cleaned
    .split(/(?:[;\n]|,(?!\d)|(?<!\d),)+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const parsed: FoodBatchItem[] = [];

  chunks.forEach((chunk, idx) => {
    // 1. Проверяем, не является ли строка сканом GS1 DataMatrix («Честный ЗНАК»)
    const gs1Item = parseGs1ChunkToItem(chunk, storeId, idx, store);
    if (gs1Item) {
      parsed.push(gs1Item);
      return;
    }

    // 2. Иначе разбираем свободный текст накладной: ищем TTL ("до 3.5ч", "3 часа", "до 0ч")
    const ttlMatch = chunk.match(/(?:до\s*)?(\d+(?:[.,]\d+)?)\s*(?:ч|час)/i);
    const ttlHours = ttlMatch ? parseFloat(ttlMatch[1].replace(',', '.')) : 8;

    // Ищем количество и единицу измерения в начале ("6 пачек ...", "4 кг ...", "3 л ...")
    const qtyMatch = chunk.match(
      /^(\d+(?:[.,]\d+)?)\s*(кг|л|шт|пач(?:ек|ки|ка)?|уп(?:аковок|аковки)?|сет(?:ок|ки)?|бутыл(?:ок|ки)?)?\s+(.+?)(?:\s+до\s+\d.*)?$/i
    );

    const quantity = qtyMatch
      ? Math.max(1, Math.round(parseFloat(qtyMatch[1].replace(',', '.'))))
      : 3;
    const rawUnit = qtyMatch?.[2]?.toLowerCase() ?? 'шт';
    const nameRaw = (qtyMatch?.[3] ?? chunk).replace(/\s+до\s+\d.*$/i, '').trim();
    const name = nameRaw.charAt(0).toUpperCase() + nameRaw.slice(1);

    const { category, tags, defaultWeightKg } = detectCategoryAndTags(name);

    let weightKgPerUnit = defaultWeightKg;
    if (rawUnit === 'кг' || rawUnit === 'л') {
      weightKgPerUnit = 1.0;
    } else {
      const gramMatch = name.match(/(\d+)\s*г/i);
      if (gramMatch) {
        weightKgPerUnit = Number((parseInt(gramMatch[1], 10) / 1000).toFixed(2));
      }
    }

    const item: FoodBatchItem = {
      id: `parsed-${Date.now()}-${idx}`,
      storeId,
      name,
      category,
      quantity,
      unit: rawUnit.startsWith('пач')
        ? 'пач'
        : rawUnit.startsWith('бутыл')
          ? 'бут'
          : rawUnit.startsWith('уп')
            ? 'уп'
            : rawUnit.startsWith('сет')
              ? 'сет'
              : rawUnit,
      weightKgPerUnit,
      ttlHours,
      tags,
    };

    const rejectedReason = validateFoodSafety(item, store);
    if (rejectedReason) {
      item.rejectedReason = rejectedReason;
    }

    parsed.push(item);
  });

  return parsed;
}

export function getEnvLlmConfig(): LlmConfig {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return {
    apiKey: env.VITE_LLM_API_KEY ?? '',
    baseUrl: env.VITE_LLM_BASE_URL ?? 'https://api.openai.com/v1',
    model: env.VITE_LLM_MODEL ?? 'gpt-4o-mini',
  };
}

/**
 * Гибридный AI-парсер накладной:
 * - Если задан API-ключ (через VITE_LLM_API_KEY или настройки в UI), вызывает OpenAI-совместимый LLM API.
 * - Всегда применяет детерминированный defense-in-depth валидатор регламента X5 поверх ответа LLM.
 * - При отсутствии ключа или ошибке сети бесшовно переключается на локальный AI-движок.
 */
export async function parseInvoiceSmart(
  text: string,
  storeId: string,
  config?: Partial<LlmConfig>,
  fetchImpl: typeof fetch = fetch,
  store?: Store
): Promise<ParseInvoiceResult> {
  const envCfg = getEnvLlmConfig();
  const apiKey = (config?.apiKey ?? envCfg.apiKey).trim();
  const baseUrl = (config?.baseUrl ?? envCfg.baseUrl).trim().replace(/\/+$/, '');
  const model = (config?.model ?? envCfg.model).trim() || 'gpt-4o-mini';

  if (!apiKey) {
    return {
      items: parseInvoiceText(text, storeId, store),
      engine: 'local',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    const response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Ты парсер накладных фудшеринга X5. Верни ТОЛЬКО JSON вида {"items":[{"name":string,"category":"bread"|"produce"|"grocery"|"dairy"|"sweet","quantity":number,"unit":string,"weightKgPerUnit":number,"ttlHours":number,"tags":("sugar"|"lactose"|"gluten"|"nuts")[]}]} без пояснений.',
          },
          { role: 'user', content: text },
        ],
      }),
    });

    clearTimeout(timer);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = payload.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('Empty LLM response');
    }

    const parsedJson = JSON.parse(rawContent) as { items?: Array<Record<string, unknown>> };
    if (!Array.isArray(parsedJson.items) || parsedJson.items.length === 0) {
      throw new Error('No items in LLM JSON');
    }

    const items: FoodBatchItem[] = parsedJson.items.map((raw, idx) => {
      const name = String(raw.name ?? 'Позиция').trim();
      const fallbackMeta = detectCategoryAndTags(name);
      const rawCat = String(raw.category ?? '');
      const category: FoodCategory = VALID_CATEGORIES.includes(rawCat as FoodCategory)
        ? (rawCat as FoodCategory)
        : fallbackMeta.category;

      const rawTags = Array.isArray(raw.tags)
        ? raw.tags.filter((t): t is DietaryTag => VALID_TAGS.includes(t as DietaryTag))
        : [];
      const mergedTags = Array.from(new Set<DietaryTag>([...rawTags, ...fallbackMeta.tags]));

      const item: FoodBatchItem = {
        id: `llm-${Date.now()}-${idx}`,
        storeId,
        name,
        category,
        quantity: Math.max(1, Math.round(Number(raw.quantity) || 1)),
        unit: String(raw.unit ?? 'шт').slice(0, 8),
        weightKgPerUnit: Math.max(0.1, Number(raw.weightKgPerUnit) || fallbackMeta.defaultWeightKg),
        ttlHours: Number.isFinite(Number(raw.ttlHours)) ? Number(raw.ttlHours) : 8,
        tags: mergedTags,
      };

      // Defense-in-depth: регламент X5 (включая холод. цепь) проверяется детерминированно даже после LLM
      const rejectedReason = validateFoodSafety(item, store);
      if (rejectedReason) {
        item.rejectedReason = rejectedReason;
      }

      return item;
    });

    return {
      items,
      engine: 'llm',
      notice: `Разобрано через LLM (${model}) + детерминированный контроль регламента X5`,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'ошибка сети';
    return {
      items: parseInvoiceText(text, storeId, store),
      engine: 'local',
      notice: `LLM API недоступен (${reason}), включён локальный fallback`,
    };
  }
}
