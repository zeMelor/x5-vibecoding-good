#!/usr/bin/env node
/**
 * Прозрачный порт формулы виджета X5 Tech (https://github.com/grechka-coding/x5-club-widget)
 * для подсчёта токенов из локальных JSONL-логов AI-агента (Antigravity / Gemini).
 *
 * Формула 1-в-1 совпадает с hooks/register.tsx официального виджета:
 *   eaten = input_tokens + output_tokens + cache_creation_input_tokens
 *   (cache_read_tokens строго исключаются!)
 *
 * Коэффициенты из PRODUCTS (hooks/register.tsx):
 *   - Гречка:   1 пачка    = 1 000 токенов
 *   - Пельмени: 1 пельмень = 100 токенов
 *   - Батон:    1 батон    = 2 000 токенов
 *   - Молоко:   1 пакет    = 1 500 токенов
 *   - Бананы:   1 банан    = 300 токенов
 *
 * Использование:
 *   node scripts/grechka-check.mjs --log path/to/transcript_full.jsonl [--svg docs/grechka-widget.svg]
 */

import fs from 'node:fs';
import path from 'node:path';

export const PRODUCTS = {
  grechka: { label: 'Гречка', per: 1000, forms: ['пачка', 'пачки', 'пачек'], of: ' гречки' },
  pelmeni: { label: 'Пельмени', per: 100, forms: ['пельмень', 'пельменя', 'пельменей'], of: '' },
  baton: { label: 'Батон', per: 2000, forms: ['батон', 'батона', 'батонов'], of: '' },
  moloko: { label: 'Молоко', per: 1500, forms: ['пакет', 'пакета', 'пакетов'], of: ' молока' },
  banany: { label: 'Бананы', per: 300, forms: ['банан', 'банана', 'бананов'], of: '' },
};

function fmt(n) {
  return Math.round(n).toLocaleString('ru-RU');
}

function plural(n, [one, few, many]) {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 19) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

export function parseTranscriptUsage(jsonlText) {
  const lines = jsonlText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  let turnsCount = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheCreationTokens = 0;
  let cacheReadTokensExcluded = 0;
  const byDay = new Map();

  for (const line of lines) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }

    const inp = Number(entry.input_tokens ?? entry.usage?.input_tokens ?? 0) || 0;
    const out = Number(entry.output_tokens ?? entry.usage?.output_tokens ?? 0) || 0;
    const cacheWrite =
      Number(entry.cache_creation_input_tokens ?? entry.usage?.cache_creation_input_tokens ?? 0) ||
      0;
    const cacheRead =
      Number(entry.cache_read_tokens ?? entry.usage?.cache_read_input_tokens ?? 0) || 0;

    if (inp === 0 && out === 0 && cacheWrite === 0 && cacheRead === 0) continue;

    turnsCount += 1;
    inputTokens += inp;
    outputTokens += out;
    cacheCreationTokens += cacheWrite;
    cacheReadTokensExcluded += cacheRead;

    const eaten = inp + out + cacheWrite;
    const rawDate = typeof entry.created_at === 'string' ? entry.created_at.slice(0, 10) : 'unknown';
    const dayBucket = byDay.get(rawDate) ?? {
      date: rawDate,
      turns: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadExcluded: 0,
      eatenTokens: 0,
    };
    dayBucket.turns += 1;
    dayBucket.inputTokens += inp;
    dayBucket.outputTokens += out;
    dayBucket.cacheReadExcluded += cacheRead;
    dayBucket.eatenTokens += eaten;
    byDay.set(rawDate, dayBucket);
  }

  const eatenTokens = inputTokens + outputTokens + cacheCreationTokens;
  const grechkaPacks = Math.floor(eatenTokens / PRODUCTS.grechka.per);
  const days = Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date));

  return {
    turnsCount,
    inputTokens,
    outputTokens,
    cacheCreationTokens,
    cacheReadTokensExcluded,
    eatenTokens,
    grechkaPacks,
    days,
  };
}

export function formatCheckReceipt(stats) {
  const p = PRODUCTS.grechka;
  const n = stats.grechkaPacks;
  const dateRange =
    stats.days.length > 1
      ? `${stats.days[0].date} — ${stats.days[stats.days.length - 1].date}`
      : stats.days[0]?.date ?? new Date().toISOString().slice(0, 10);

  const lines = [
    '==========================================',
    '     X5 КЛУБ × ВЫРУЧАЕМ.AI (ПОРТ /чек)    ',
    '        кассовый чек токенов (гречка)     ',
    `          ${dateRange}`,
    '------------------------------------------',
    `Гречка, 1 пачка = ${fmt(p.per)} ток.`,
    `  ${fmt(n)} × ${fmt(p.per)} = ${fmt(n * p.per)} ток.`,
    '------------------------------------------',
    `Входные токены (input):   ${fmt(stats.inputTokens)}`,
    `Выходные токены (output): ${fmt(stats.outputTokens)}`,
    `Исключено cache reads:    ${fmt(stats.cacheReadTokensExcluded)}`,
    `Ходов модели в логе:      ${fmt(stats.turnsCount)}`,
    '------------------------------------------',
    `ИТОГО СЪЕДЕНО:            ${fmt(stats.eatenTokens)} ток.`,
    `В ПАЧКАХ ГРЕЧКИ:          ${fmt(n)} ${plural(n, p.forms)}${p.of}`,
    '',
    'По дням разработки:',
    ...stats.days.map(
      (d) =>
        `  ${d.date}: ${fmt(d.eatenTokens)} ток. -> ${fmt(Math.floor(d.eatenTokens / 1000))} пач. (${d.turns} ходов)`
    ),
    '',
    'Это также:',
    ...Object.values(PRODUCTS)
      .filter((o) => o !== p)
      .map((o) => {
        const k = Math.floor(stats.eatenTokens / o.per);
        return `  · ${fmt(k)} ${plural(k, o.forms)}${o.of}`;
      }),
    '==========================================',
    'Формула: grechka-coding/x5-club-widget',
    '  (input + output + cache_write, без cache_read)',
  ];

  return lines.join('\n');
}

export function renderWidgetSvg(stats) {
  const n = stats.grechkaPacks;
  const unitsText = `${plural(n, PRODUCTS.grechka.forms)} гречки`;
  const dateRange =
    stats.days.length > 1
      ? `${stats.days[0].date} — ${stats.days[stats.days.length - 1].date}`
      : stats.days[0]?.date ?? '';

  const dayRows = stats.days
    .map((d, idx) => {
      const y = 216 + idx * 24;
      const packs = Math.floor(d.eatenTokens / 1000);
      return `
      <text x="32" y="${y}" fill="#C3EB91" font-family="monospace" font-size="12">${d.date}</text>
      <text x="150" y="${y}" fill="#FFFFFF" opacity="0.85" font-family="monospace" font-size="12">${fmt(d.eatenTokens)} ток. (${d.turns} ходов)</text>
      <text x="648" y="${y}" text-anchor="end" fill="#FFFFFF" font-family="monospace" font-size="12" font-weight="600">${fmt(packs)} пач.</text>`;
    })
    .join('');

  const height = 278 + Math.max(0, stats.days.length - 1) * 24;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="${height}" viewBox="0 0 680 ${height}" fill="none">
  <defs>
    <radialGradient id="bgGlow" cx="92%" cy="12%" r="72%">
      <stop offset="0%" stop-color="#5FAF2D" stop-opacity="0.32" />
      <stop offset="100%" stop-color="#042E09" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="680" height="${height}" rx="22" fill="#042E09" />
  <rect width="680" height="${height}" rx="22" fill="url(#bgGlow)" />
  <rect x="1" y="1" width="678" height="${height - 2}" rx="21" stroke="#5FAF2D" stroke-opacity="0.45" />

  <!-- Шапка -->
  <rect x="28" y="24" width="232" height="28" rx="14" fill="#5FAF2D" />
  <text x="44" y="42" fill="#FFFFFF" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700">X5 КЛУБ · ЧЕК ТОКЕНОВ (/чек)</text>
  <text x="648" y="42" text-anchor="end" fill="#C3EB91" font-family="monospace" font-size="12">${dateRange}</text>

  <!-- Главные показатели -->
  <text x="32" y="88" fill="#FFFFFF" opacity="0.7" font-family="Segoe UI, Arial, sans-serif" font-size="12">Потрачено на разработку (без cache reads)</text>
  <text x="32" y="128" fill="#FFFFFF" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="600">${fmt(n)} <tspan font-size="20" fill="#C3EB91">${unitsText}</tspan></text>

  <text x="648" y="96" text-anchor="end" fill="#FFFFFF" opacity="0.7" font-family="Segoe UI, Arial, sans-serif" font-size="12">Токены по формуле x5-club-widget</text>
  <text x="648" y="126" text-anchor="end" fill="#FFFFFF" font-family="monospace" font-size="22" font-weight="600">${fmt(stats.eatenTokens)} ток.</text>

  <!-- Разделитель и прозрачный аудит -->
  <line x1="32" y1="150" x2="648" y2="150" stroke="#FFFFFF" stroke-opacity="0.16" stroke-dasharray="5 4" />
  <text x="32" y="176" fill="#FFFFFF" opacity="0.82" font-family="monospace" font-size="12">input: ${fmt(stats.inputTokens)}  |  output: ${fmt(stats.outputTokens)}  |  исключено cache_read: ${fmt(stats.cacheReadTokensExcluded)}</text>
  <text x="32" y="196" fill="#FFFFFF" opacity="0.55" font-family="Segoe UI, Arial, sans-serif" font-size="11">Разбивка по дням из реальных логов сессии (scripts/grechka-check.mjs):</text>
  ${dayRows}

  <!-- Футер -->
  <line x1="32" y1="${height - 44}" x2="648" y2="${height - 44}" stroke="#FFFFFF" stroke-opacity="0.14" />
  <text x="32" y="${height - 20}" fill="#FFFFFF" opacity="0.65" font-family="Segoe UI, Arial, sans-serif" font-size="11">Формула 1-в-1: github.com/grechka-coding/x5-club-widget (1 пачка = 1 000 ток.)</text>
  <text x="648" y="${height - 20}" text-anchor="end" fill="#C3EB91" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="600">Выручаем.AI</text>
</svg>
`;
}

// CLI-запуск
const isMain = process.argv[1] && path.resolve(process.argv[1]).endsWith('grechka-check.mjs');
if (isMain) {
  const args = process.argv.slice(2);
  const logIdx = args.indexOf('--log');
  const svgIdx = args.indexOf('--svg');

  if (logIdx === -1 || !args[logIdx + 1]) {
    console.error('Использование: node scripts/grechka-check.mjs --log <path/to/transcript_full.jsonl> [--svg docs/grechka-widget.svg]');
    process.exit(1);
  }

  const logPath = path.resolve(args[logIdx + 1]);
  const raw = fs.readFileSync(logPath, 'utf-8');
  const stats = parseTranscriptUsage(raw);

  console.log(formatCheckReceipt(stats));

  if (svgIdx !== -1 && args[svgIdx + 1]) {
    const svgPath = path.resolve(args[svgIdx + 1]);
    fs.mkdirSync(path.dirname(svgPath), { recursive: true });
    fs.writeFileSync(svgPath, renderWidgetSvg(stats), 'utf-8');
    console.log(`\nSVG-карточка сохранена: ${svgPath}`);
  }
}
