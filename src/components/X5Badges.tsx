import { StoreChain } from '../types';

/** Фирменный знак листка X5 */
export function X5LeafMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 17C4.5 9.2 10.2 4 19.5 4C19.5 13.3 14.3 19.5 6.8 19.5C5.9 19.5 5.1 19.4 4.5 19.1V17Z"
        fill="#5FAF2D"
      />
      <path
        d="M4.8 19.2C7.8 15.6 11.4 12.1 16.2 9"
        stroke="#042E09"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Аккуратные минималистичные векторные знаки торговых сетей X5 (без букв внутри шариков):
 * - Пятёрочка: минималистичное красное яблочко с зелёным листком
 * - Перекрёсток: зелёный клевер-перекрёсток
 * - Чижик: тёплый золотистый ромб с крылом
 * - Даркстор X5: фирменный листок X5 в глубоком лесном круге
 */
export function StoreChainMark({ chain, size = 18 }: { chain: StoreChain; size?: number }) {
  if (chain === 'Пятёрочка') {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-md bg-[#FDF0F0] p-1"
        title="Пятёрочка"
      >
        <svg width={size - 4} height={size - 4} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8.4 4.1C9.4 2.4 11.2 1.8 12.6 2C12.3 3.5 11.1 4.6 9.3 4.8"
            fill="#5FAF2D"
          />
          <path
            d="M8 4.8C5.4 4.8 3.5 6.8 3.5 9.4C3.5 12.2 5.4 14.2 8 14.2C10.6 14.2 12.5 12.2 12.5 9.4C12.5 6.8 10.6 4.8 8 4.8Z"
            fill="#E31E24"
          />
        </svg>
      </span>
    );
  }

  if (chain === 'Перекрёсток') {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-md bg-[#EBF7EE] p-1"
        title="Перекрёсток"
      >
        <svg width={size - 4} height={size - 4} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="4.4" r="2.7" fill="#009944" />
          <circle cx="4.8" cy="9.8" r="2.7" fill="#009944" />
          <circle cx="11.2" cy="9.8" r="2.7" fill="#5FAF2D" />
          <circle cx="8" cy="8.2" r="1.4" fill="#EBF7EE" />
        </svg>
      </span>
    );
  }

  if (chain === 'Чижик') {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-md bg-[#FEF9E0] p-1"
        title="Чижик"
      >
        <svg width={size - 4} height={size - 4} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M2.5 9.5C2.5 6.2 5.2 3.5 8.8 3.5C11.4 3.5 13.2 5 13.5 7.2L14.5 7.8L13.1 8.9C12.4 11.4 10.2 13 7.4 13C4.6 13 2.5 11.5 2.5 9.5Z"
            fill="#F5C400"
          />
          <circle cx="10.4" cy="6.8" r="1.1" fill="#1D1F23" />
        </svg>
      </span>
    );
  }

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-md bg-x5-forest p-1"
      title="Даркстор X5"
    >
      <svg width={size - 4} height={size - 4} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4.5 17C4.5 9.2 10.2 4 19.5 4C19.5 13.3 14.3 19.5 6.8 19.5C5.9 19.5 5.1 19.4 4.5 19.1V17Z"
          fill="#84C950"
        />
      </svg>
    </span>
  );
}
