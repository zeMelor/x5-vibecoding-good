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

/** Минималистичная фирменная метка торговой сети X5 (Пятёрочка / Перекрёсток / Чижик / Даркстор X5) */
export function StoreChainMark({ chain }: { chain: StoreChain }) {
  if (chain === 'Пятёрочка') {
    return (
      <span
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E31E24] text-[10px] font-bold text-white"
        title="Пятёрочка"
      >
        5
      </span>
    );
  }
  if (chain === 'Перекрёсток') {
    return (
      <span
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#009944] text-[10px] font-bold text-white"
        title="Перекрёсток"
      >
        П
      </span>
    );
  }
  if (chain === 'Чижик') {
    return (
      <span
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FCD116] text-[10px] font-bold text-[#1D1F23]"
        title="Чижик"
      >
        Ч
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-x5-forest text-[9px] font-bold text-x5-lime"
      title="Даркстор X5"
    >
      X5
    </span>
  );
}
