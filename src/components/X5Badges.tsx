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
 * Фирменные знаки торговых сетей экосистемы X5:
 * - Пятёрочка: красный круг в белом контуре, белая пятёрка с зелёным листком вместо верхней перекладины
 * - Перекрёсток: 4 каплевидных лепестка разных оттенков зелёного на чистой светлой подложке
 * - Чижик: мягкая жёлтая плашка с лаконичным силуэтом чижика
 * - Даркстор X5: глубокий лесной знак с фирменным листком X5
 */
export function StoreChainMark({ chain, size = 22 }: { chain: StoreChain; size?: number }) {
  if (chain === 'Пятёрочка') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        className="shrink-0"
        aria-label="Пятёрочка"
      >
        {/* Красный круг с тонкой белой каймой */}
        <circle cx="14" cy="14" r="13" fill="#E31E24" stroke="#FFFFFF" strokeWidth="1.2" />
        {/* Белый ореол-вырубка под зелёный листок + ножка пятёрки */}
        <path
          d="M19.8 6.4C17.2 5.4 13.2 5.8 10.6 7.8L8.8 14.6L11.2 15.3C11.9 14.7 12.8 14.4 13.8 14.4C15.4 14.4 16.5 15.4 16.5 16.9C16.5 18.5 15.2 19.7 13.4 19.7C12.1 19.7 11.1 19.2 10.4 18.3L8.2 19.8C9.4 21.4 11.2 22.3 13.6 22.3C17.1 22.3 19.6 20 19.6 16.7C19.6 13.7 17.4 11.8 14.4 11.8C13.4 11.8 12.5 12 11.8 12.4L12.5 9.8C15.1 9.9 18.4 9.1 19.8 6.4Z"
          fill="#FFFFFF"
        />
        {/* Фирменный зелёный листок Пятёрочки сверху */}
        <path
          d="M12.2 8.7C12.7 6.7 15.4 5.9 18.6 6.4C17.7 8.4 15.3 9.2 12.2 8.7Z"
          fill="#009B3A"
        />
      </svg>
    );
  }

  if (chain === 'Перекрёсток') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        className="shrink-0"
        aria-label="Перекрёсток"
      >
        {/* Чистая белая круглая/мягкая подложка с едва заметной рамкой */}
        <rect x="0.5" y="0.5" width="27" height="27" rx="7" fill="#FFFFFF" stroke="#E5E9E3" />
        {/* Верхний лепесток (салатово-зелёный) */}
        <path
          d="M14 12.4C11.5 10.3 10.6 7.8 11.9 6.2C13 4.8 15 4.8 16.1 6.2C17.4 7.8 16.5 10.3 14 12.4Z"
          fill="#55AE32"
        />
        {/* Левый лепесток (яркий лаймовый) */}
        <path
          d="M12.4 14C10.3 16.5 7.8 17.4 6.2 16.1C4.8 15 4.8 13 6.2 11.9C7.8 10.6 10.3 11.5 12.4 14Z"
          fill="#A5D83A"
        />
        {/* Правый лепесток (классический зелёный) */}
        <path
          d="M15.6 14C17.7 11.5 20.2 10.6 21.8 11.9C23.2 13 23.2 15 21.8 16.1C20.2 17.4 17.7 16.5 15.6 14Z"
          fill="#279B37"
        />
        {/* Нижний лепесток (глубокий тёмно-зелёный) */}
        <path
          d="M14 15.6C16.5 17.7 17.4 20.2 16.1 21.8C15 23.2 13 23.2 11.9 21.8C10.6 20.2 11.5 17.7 14 15.6Z"
          fill="#005A2B"
        />
      </svg>
    );
  }

  if (chain === 'Чижик') {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-[7px] bg-[#FEF9E0]"
        style={{ width: size, height: size }}
        title="Чижик"
      >
        <svg width={size - 5} height={size - 5} viewBox="0 0 16 16" fill="none" aria-hidden="true">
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
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0"
      aria-label="Даркстор X5"
    >
      <rect width="24" height="24" rx="7" fill="#042E09" />
      <path
        d="M6.2 16.4C6.2 10.6 10.6 6.4 17.8 6.4C17.8 13.6 13.6 18 8 18C7.3 18 6.7 17.9 6.2 17.7V16.4Z"
        fill="#5FAF2D"
      />
      <path
        d="M6.6 17.7C8.9 15 11.8 12.3 15.4 10"
        stroke="#C3EB91"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
