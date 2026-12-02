import { ChangeEvent, useRef, useState } from 'react';
import {
  IconAlert,
  IconCheck,
  IconCold,
  IconKey,
  IconMic,
  IconMicOff,
  IconPlus,
  IconSpinner,
  IconTable,
  IconTrash,
  IconUpload,
} from './X5Icons';
import { FoodBatchItem, LlmConfig, Store } from '../types';
import { getDispositionAdvice } from '../algorithms/packing';
import { CATEGORY_LABELS, DEMO_INVOICE_PRESETS, formatNum, TAG_LABELS } from '../data/mockData';
import { getEnvLlmConfig, parseInvoiceSmart, parseInvoiceText } from '../services/aiParser';
import { parseStoreCsv, SAMPLE_STORE_CSV } from '../services/csvInvoiceParser';
import { buildFreshGs1DemoText } from '../services/gs1Parser';
import { StoreChainMark } from './X5Badges';

interface StorePanelProps {
  stores: Store[];
  items: FoodBatchItem[];
  onAddItems: (newItems: FoodBatchItem[]) => void;
  onRemoveItem: (id: string) => void;
  initialPreviewPresetIdx?: number | null;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function StorePanel({
  stores,
  items,
  onAddItems,
  onRemoveItem,
  initialPreviewPresetIdx,
}: StorePanelProps) {
  const defaultPreset = DEMO_INVOICE_PRESETS[initialPreviewPresetIdx ?? 0] ?? DEMO_INVOICE_PRESETS[0];
  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    defaultPreset?.storeId ?? stores[0]?.id ?? 'store-1'
  );
  const [invoiceText, setInvoiceText] = useState<string>(defaultPreset.text);
  const [previewItems, setPreviewItems] = useState<FoodBatchItem[]>(() => {
    if (initialPreviewPresetIdx == null) return [];
    const presetStore = stores.find((s) => s.id === defaultPreset.storeId);
    return parseInvoiceText(defaultPreset.text, defaultPreset.storeId, presetStore);
  });
  const [isParsing, setIsParsing] = useState(false);
  const [parseEngine, setParseEngine] = useState<'local' | 'llm'>('local');
  const [parseNotice, setParseNotice] = useState<string | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const [showLlmSettings, setShowLlmSettings] = useState(false);
  const [llmConfig, setLlmConfig] = useState<LlmConfig>(() => getEnvLlmConfig());

  const selectedStore = stores.find((s) => s.id === selectedStoreId);

  const handleDownloadSampleCsv = () => {
    const blob = new Blob(['\uFEFF' + SAMPLE_STORE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'x5-writeoff-sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const text = await file.text();
    const res = parseStoreCsv(text, selectedStoreId, stores);
    setPreviewItems(res.items);
    setParseEngine('local');
    setParseNotice(
      res.items.length > 0
        ? `CSV «${file.name}» разобран локально в браузере: ${res.items.length} поз. (без отправки на сервер)`
        : `В файле «${file.name}» не найдено позиций. Проверьте формат столбцов.`
    );
  };

  const handleParse = async (overrideText?: string, overrideStoreId?: string) => {
    const textToParse = overrideText ?? invoiceText;
    const storeToUse = overrideStoreId ?? selectedStoreId;
    const storeObj = stores.find((s) => s.id === storeToUse);
    if (!textToParse.trim()) return;

    setIsParsing(true);
    setParseNotice(null);
    const result = await parseInvoiceSmart(textToParse, storeToUse, llmConfig, fetch, storeObj);
    setPreviewItems(result.items);
    setParseEngine(result.engine);
    setParseNotice(result.notice ?? null);
    setIsParsing(false);
  };

  const handleCommit = () => {
    if (previewItems.length === 0) return;
    onAddItems(previewItems);
    setPreviewItems([]);
    setParseNotice(null);
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError('Голосовой ввод работает в Chrome и Edge.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'ru-RU';
    rec.interimResults = false;
    rec.continuous = false;

    rec.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0]?.transcript ?? '')
        .join(', ')
        .trim();
      if (transcript) {
        setInvoiceText((prev) => (prev.trim() ? `${prev.trim()}, ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setVoiceError('Не удалось распознать речь. Проверьте доступ к микрофону.');
      setIsListening(false);
    };
    rec.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const approvedTotalKg = items
    .filter((i) => !i.rejectedReason)
    .reduce((s, i) => s + i.quantity * i.weightKgPerUnit, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-x5-forest sm:text-[30px] sm:leading-[1.15]">
          Приёмка остатков в магазине
        </h1>
        <p className="mt-1 text-sm text-x5-muted">
          Вставьте текст, скан «Честный ЗНАК» (GS1 DataMatrix), голос или CSV. Система проверит сроки и регламент X5.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-card border border-x5-border bg-x5-sage p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-x5-forest">Новая партия</h2>
              <button
                type="button"
                onClick={() => setShowLlmSettings((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs text-x5-muted transition hover:text-x5-forest"
              >
                <IconKey className="h-3.5 w-3.5" />
                {llmConfig.apiKey ? 'Внешняя LLM' : 'Настройки разбора'}
              </button>
            </div>

            {showLlmSettings && (
              <div className="mb-4 space-y-2.5 rounded-xl border border-x5-border bg-white p-4 text-xs">
                <div className="flex items-center justify-between font-medium text-x5-forest">
                  <span>Подключение OpenAI-совместимой LLM</span>
                  <span className="text-[11px] text-x5-caption">Необязательно</span>
                </div>
                <input
                  type="password"
                  value={llmConfig.apiKey}
                  onChange={(e) => setLlmConfig((c) => ({ ...c, apiKey: e.target.value }))}
                  placeholder="API-ключ (без него работает встроенный разбор)"
                  className="w-full rounded-lg border border-x5-border bg-x5-sage px-3 py-2 text-xs text-x5-ink focus:border-x5-green focus:bg-white focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={llmConfig.baseUrl}
                    onChange={(e) => setLlmConfig((c) => ({ ...c, baseUrl: e.target.value }))}
                    placeholder="Base URL"
                    className="rounded-lg border border-x5-border bg-x5-sage px-3 py-2 text-xs text-x5-ink focus:border-x5-green focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={llmConfig.model}
                    onChange={(e) => setLlmConfig((c) => ({ ...c, model: e.target.value }))}
                    placeholder="gpt-4o-mini"
                    className="rounded-lg border border-x5-border bg-x5-sage px-3 py-2 text-xs text-x5-ink focus:border-x5-green focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <label className="font-medium text-x5-ink">Магазин</label>
              {selectedStore && (
                <span
                  className={`inline-flex items-center gap-1 ${
                    selectedStore.hasColdChain ? 'font-medium text-x5-lilac' : 'text-x5-muted'
                  }`}
                >
                  {selectedStore.hasColdChain ? (
                    <>
                      <IconCold className="h-3.5 w-3.5" />
                      Есть термозона
                    </>
                  ) : (
                    'Без термозоны для молочки'
                  )}
                </span>
              )}
            </div>

            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="mb-3.5 w-full rounded-xl border border-x5-border bg-white px-3.5 py-2.5 text-sm text-x5-ink focus:border-x5-green focus:outline-none"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.address})
                </option>
              ))}
            </select>

            <div className="mb-2 text-xs text-x5-muted">Примеры накладных и сканов ТСД:</div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {DEMO_INVOICE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setSelectedStoreId(preset.storeId);
                    setInvoiceText(preset.text);
                    void handleParse(preset.text, preset.storeId);
                  }}
                  className="rounded-lg border border-x5-border bg-white px-2.5 py-1.5 text-xs text-x5-charcoal transition hover:border-x5-green hover:text-x5-forest"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  const darkstoreId =
                    stores.find((s) => s.chain === 'Даркстор X5')?.id ?? selectedStoreId;
                  const gs1Text = buildFreshGs1DemoText();
                  setSelectedStoreId(darkstoreId);
                  setInvoiceText(gs1Text);
                  void handleParse(gs1Text, darkstoreId);
                }}
                className="rounded-lg border border-x5-forest/30 bg-[#EEF5EC] px-2.5 py-1.5 text-xs font-medium text-x5-forest transition hover:border-x5-forest"
              >
                Скан ТСД (Честный ЗНАК)
              </button>
            </div>

            <textarea
              rows={4}
              value={invoiceText}
              onChange={(e) => setInvoiceText(e.target.value)}
              placeholder="Например: 6 батонов до 3ч, 4 кг помидоров до 10ч, 2 кг сырой курицы до 5ч..."
              className="w-full rounded-xl border border-x5-border bg-white p-3.5 text-sm text-x5-ink placeholder:text-x5-caption focus:border-x5-green focus:outline-none"
            />

            {voiceError && (
              <div className="mt-2 text-xs font-medium text-x5-red">{voiceError}</div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleParse()}
                disabled={isParsing}
                className="inline-flex min-w-[200px] flex-1 items-center justify-center gap-2 rounded-lg bg-x5-forest px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-x5-green-deep disabled:opacity-60"
              >
                {isParsing && <IconSpinner className="h-3.5 w-3.5" />}
                <span>{isParsing ? 'Проверяем позиции...' : 'Проверить по регламенту X5'}</span>
              </button>

              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium transition ${
                  isListening
                    ? 'animate-pulse border-x5-red bg-x5-red/10 text-x5-red'
                    : 'border-x5-border bg-white text-x5-charcoal hover:border-x5-forest'
                }`}
                title="Надиктовать накладную голосом"
              >
                {isListening ? (
                  <IconMicOff className="h-4 w-4" />
                ) : (
                  <IconMic className="h-4 w-4" />
                )}
                <span>{isListening ? 'Стоп' : 'Голос'}</span>
              </button>
            </div>

            {/* Локальный импорт выгрузки 1С / SAP в формате CSV */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-x5-border pt-3.5 text-xs">
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,.txt,text/csv"
                onChange={(e) => void handleCsvFile(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-x5-border bg-white px-3 py-1.5 font-medium text-x5-forest transition hover:border-x5-green hover:text-x5-green-deep"
              >
                <IconUpload className="h-3.5 w-3.5 text-x5-green" />
                Загрузить CSV (1С / SAP)
              </button>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 text-x5-muted transition hover:text-x5-forest"
              >
                <IconTable className="h-3.5 w-3.5" />
                Скачать пример CSV
              </button>
            </div>
          </div>

          {isParsing && (
            <div
              className="overflow-hidden rounded-card border border-x5-border bg-white p-5"
              aria-busy="true"
              aria-label="Разбор позиций накладной"
            >
              <div className="h-3.5 w-40 animate-pulse rounded bg-x5-border" />
              <div className="mt-4 space-y-3">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="space-y-1.5 border-t border-x5-border pt-3 first:border-0 first:pt-0">
                    <div className="flex justify-between gap-4">
                      <div className="h-3 w-48 animate-pulse rounded bg-x5-border" />
                      <div className="h-3 w-14 animate-pulse rounded bg-x5-border" />
                    </div>
                    <div className="h-2.5 w-32 animate-pulse rounded bg-[#EDF1EC]" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isParsing && previewItems.length > 0 && (
            <div className="overflow-hidden rounded-card border border-x5-green/50 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-x5-border bg-[#F4F6F3] px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-semibold text-x5-forest">
                    Результат проверки ({previewItems.length})
                  </h3>
                  <div className="text-xs text-x5-muted">
                    {parseEngine === 'llm' ? 'Разобрано через LLM' : 'Встроенный разбор и контроль X5'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCommit}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-x5-green px-3.5 py-2 text-xs font-medium text-white transition hover:bg-x5-green-deep"
                >
                  <IconPlus className="h-3.5 w-3.5" />
                  Добавить в систему
                </button>
              </div>

              {parseNotice && (
                <div className="border-b border-x5-border bg-white px-5 py-2 text-xs text-x5-muted">
                  {parseNotice}
                </div>
              )}

              <div className="divide-y divide-x5-border">
                {previewItems.map((item) => {
                  const itemStore = stores.find((s) => s.id === item.storeId);
                  const advice = getDispositionAdvice(item, itemStore);
                  return (
                    <div
                      key={item.id}
                      className={`px-5 py-3.5 text-xs ${
                        item.rejectedReason ? 'bg-x5-red/[0.03]' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 tabular-nums">
                        <span className="font-semibold text-x5-forest">
                          {item.name} · {item.quantity} {item.unit} (
                          {formatNum(item.quantity * item.weightKgPerUnit)} кг)
                        </span>
                        <span className="shrink-0 text-x5-muted">
                          до {formatNum(item.ttlHours)} ч
                        </span>
                      </div>
                      {item.rejectedReason ? (
                        <div className="mt-1.5 flex items-start gap-1.5 font-medium text-x5-red">
                          <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{item.rejectedReason}</span>
                        </div>
                      ) : (
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-x5-green-deep">
                          <span className="inline-flex items-center gap-1">
                            <IconCheck className="h-3.5 w-3.5" />
                            Допущено, {CATEGORY_LABELS[item.category].toLowerCase()}
                          </span>
                          <span
                            title={advice.hint}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                              advice.action === 'markdown_or_foodsharing'
                                ? 'border border-amber-300/70 bg-amber-50 text-amber-900'
                                : 'bg-[#EEF5EC] text-x5-green-deep'
                            }`}
                          >
                            {advice.label}
                          </span>
                          {item.tags.length > 0 && (
                            <span className="text-x5-lilac">
                              ({item.tags.map((t) => TAG_LABELS[t].toLowerCase()).join(', ')})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-card border border-x5-border bg-white lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-x5-border px-6 py-4">
            <h2 className="text-sm font-semibold text-x5-forest">
              Партии к выдаче ({items.length})
            </h2>
            <span className="tabular-nums text-xs font-medium text-x5-green-deep">
              Допущено {formatNum(approvedTotalKg)} кг
            </span>
          </div>

          <div className="max-h-[580px] divide-y divide-x5-border overflow-y-auto">
            {items.map((item) => {
              const store = stores.find((s) => s.id === item.storeId);
              const urgent = !item.rejectedReason && item.ttlHours < 4;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-4 px-6 py-3.5 transition-colors ${
                    item.rejectedReason ? 'bg-x5-red/[0.03]' : 'hover:bg-x5-sage/50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {store && <StoreChainMark chain={store.chain} />}
                      <span className="text-sm font-medium text-x5-forest">{item.name}</span>
                      <span className="text-xs text-x5-muted">{store?.name}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-x5-muted tabular-nums">
                      <span>
                        {item.quantity} {item.unit} ({formatNum(item.quantity * item.weightKgPerUnit)} кг)
                      </span>
                      <span>·</span>
                      <span>{CATEGORY_LABELS[item.category]}</span>
                      {item.tags.length > 0 && (
                        <span className="text-x5-lilac">
                          ({item.tags.map((t) => TAG_LABELS[t].toLowerCase()).join(', ')})
                        </span>
                      )}
                    </div>
                    {item.rejectedReason && (
                      <div className="mt-1 text-xs font-medium text-x5-red">
                        {item.rejectedReason}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-3 tabular-nums">
                    <span
                      className={`text-xs font-medium ${
                        item.rejectedReason || urgent ? 'text-x5-red' : 'text-x5-green-deep'
                      }`}
                    >
                      {item.rejectedReason ? 'Отклонено' : `до ${formatNum(item.ttlHours)} ч`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="rounded-lg p-1.5 text-x5-caption transition hover:bg-x5-red/10 hover:text-x5-red"
                      title="Удалить позицию"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
