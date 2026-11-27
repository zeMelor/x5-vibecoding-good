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
 * Проработанные фирменные app-иконки торговых сетей экосистемы X5 (22×22px):
 * - Пятёрочка: фирменный красный знак с геометрической пятёркой и зелёным листком сверху
 * - Перекрёсток: фирменный четырёхлистный клевер с перекрёстком в центре
 * - Чижик: жёлтая иконка с узнаваемым силуэтом птички и хохолком
 * - Даркстор X5: глубокий лесной знак с фирменным листком X5
 */
export function StoreChainMark({ chain, size = 22 }: { chain: StoreChain; size?: number }) {
  if (chain === 'Пятёрочка') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className="shrink-0"
        aria-label="Пятёрочка"
      >
        <rect width="24" height="24" rx="7" fill="#E31E24" />
        {/* Зелёный листок Пятёрочки над пятёркой */}
        <path
          d="M12.6 5.4C13.9 3.6 16.1 3.1 17.8 3.6C17.3 5.3 15.6 6.4 13.5 6.3L12.6 5.4Z"
          fill="#6AC335"
        />
        {/* Фирменная округлая белая пятёрка */}
        <path
          d="M15.4 7.5H9.6L9 11.4C9.7 10.9 10.7 10.6 11.8 10.6C14.3 10.6 16 12.1 16 14.3C16 16.8 14 18.6 11.2 18.6C9.3 18.6 7.8 17.8 7.1 16.5L8.9 15.2C9.4 16 10.2 16.5 11.3 16.5C12.7 16.5 13.6 15.6 13.6 14.3C13.6 13.1 12.7 12.3 11.3 12.3C10.3 12.3 9.5 12.7 8.9 13.2L7.1 12.5L8 5.6H15.4V7.5Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (chain === 'Перекрёсток') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className="shrink-0"
        aria-label="Перекрёсток"
      >
        <rect width="24" height="24" rx="7" fill="#009944" />
        {/* Четырёхлистный клевер Перекрёстка с перекрестием в центре */}
        <path
          d="M12 10.7C10.6 9.3 10.1 7.2 11.2 5.7C11.6 5.1 12.4 5.1 12.8 5.7C13.9 7.2 13.4 9.3 12 10.7Z"
          fill="#FFFFFF"
        />
        <path
          d="M12 13.3C13.4 14.7 13.9 16.8 12.8 18.3C12.4 18.9 11.6 18.9 11.2 18.3C10.1 16.8 10.6 14.7 12 13.3Z"
          fill="#FFFFFF"
        />
        <path
          d="M10.7 12C9.3 13.4 7.2 13.9 5.7 12.8C5.1 12.4 5.1 11.6 5.7 11.2C7.2 10.1 9.3 10.6 10.7 12Z"
          fill="#C3EB91"
        />
        <path
          d="M13.3 12C14.7 10.6 16.8 10.1 18.3 11.2C18.9 11.6 18.9 12.4 18.3 12.8C16.8 13.9 14.7 13.4 13.3 12Z"
          fill="#C3EB91"
        />
        <circle cx="12" cy="12" r="1.5" fill="#009944" />
      </svg>
    );
  }

  if (chain === 'Чижик') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className="shrink-0"
        aria-label="Чижик"
      >
        <rect width="24" height="24" rx="7" fill="#FFDD00" />
        {/* Фирменная птичка Чижик с хохолком и клювом */}
        <path
          d="M6.2 14.2C6.2 10.4 9.1 7.6 13 7.6C14.8 7.6 16.4 8.3 17.3 9.7L19.4 10.5L17.6 11.9C17.2 15.1 14.6 17.5 11.1 17.5C8.3 17.5 6.2 16.1 6.2 14.2Z"
          fill="#1D1F23"
        />
        {/* Хохолок */}
        <path
          d="M11.6 7.8C11.9 6.2 13 5.2 14.4 5.2C13.9 6.3 13.4 7.1 13.2 7.8H11.6Z"
          fill="#1D1F23"
        />
        {/* Крыло и глаз */}
        <path
          d="M8.5 13.8C9.8 12.3 11.8 12.1 13.4 13.1C12.2 14.8 10.2 15.3 8.5 13.8Z"
          fill="#FFDD00"
        />
        <circle cx="14.9" cy="10.4" r="1.15" fill="#FFDD00" />
      </svg>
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
