import { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/**
 * Авторский минималистичный набор геометрических иконок для Выручаем.AI
 * (чёткие прямые стыки, единая сетка 20x20, без сторонних шаблонных наборов).
 */
function BaseIcon({ className = 'h-4 w-4', children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconArrowRight(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 10h11" />
      <path d="M11 5.5 15.5 10 11 14.5" />
    </BaseIcon>
  );
}

export function IconChevronRight(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M7.5 4.5 13 10l-5.5 5.5" />
    </BaseIcon>
  );
}

export function IconChevronDown(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 7.5 10 13l5.5-5.5" />
    </BaseIcon>
  );
}

export function IconChevronUp(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 12.5 10 7l5.5 5.5" />
    </BaseIcon>
  );
}

export function IconClose(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5 5l10 10M15 5 5 15" />
    </BaseIcon>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 10.5 8 14.5 16 5.5" />
    </BaseIcon>
  );
}

export function IconAlert(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M10 3 17.5 16.5H2.5L10 3Z" />
      <path d="M10 8v4" />
      <rect x="9.3" y="13.8" width="1.4" height="1.4" fill="currentColor" stroke="none" />
    </BaseIcon>
  );
}

export function IconBell(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5 13.5V9a5 5 0 0 1 10 0v4.5l1.5 1.5H3.5L5 13.5Z" />
      <path d="M8.2 17a1.8 1.8 0 0 0 3.6 0" />
    </BaseIcon>
  );
}

export function IconPulse(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M2.5 10h3.5l2-5.5 3.5 11 2-5.5h4" />
    </BaseIcon>
  );
}

export function IconSliders(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 5.5h14M3 10h14M3 14.5h14" />
      <rect x="6" y="4" width="2.5" height="3" fill="currentColor" stroke="none" />
      <rect x="12" y="8.5" width="2.5" height="3" fill="currentColor" stroke="none" />
      <rect x="8" y="13" width="2.5" height="3" fill="currentColor" stroke="none" />
    </BaseIcon>
  );
}

export function IconReset(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 9.5a5.5 5.5 0 1 1 1.5 4" />
      <path d="M4 5.5v4h4" />
    </BaseIcon>
  );
}

export function IconCold(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M10 2.5v15M3.5 6.25l13 7.5M16.5 6.25l-13 7.5" />
    </BaseIcon>
  );
}

export function IconRoute(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3" y="3" width="3.5" height="3.5" />
      <rect x="13.5" y="13.5" width="3.5" height="3.5" />
      <path d="M6.5 4.8H13a2 2 0 0 1 0 4H7a2 2 0 0 0 0 4h6.5" />
    </BaseIcon>
  );
}

export function IconLine(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 16 16 4" />
      <rect x="2.8" y="14.5" width="2.7" height="2.7" fill="currentColor" stroke="none" />
      <rect x="14.5" y="2.8" width="2.7" height="2.7" fill="currentColor" stroke="none" />
    </BaseIcon>
  );
}

export function IconKey(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="7" cy="10" r="3" />
      <path d="M10 10h7.5M14.5 10v2.5M17 10v2" />
    </BaseIcon>
  );
}

export function IconMic(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="7.5" y="3" width="5" height="8" rx="2.5" />
      <path d="M5 10.5a5 5 0 0 0 10 0M10 15.5V18" />
    </BaseIcon>
  );
}

export function IconMicOff(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 4l12 12" />
      <path d="M7.5 7.5V11a2.5 2.5 0 0 0 4.2 1.8" />
      <path d="M12.5 9V5.5a2.5 2.5 0 0 0-4.6-1.3" />
      <path d="M10 15.5V18" />
    </BaseIcon>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M10 4v12M4 10h12" />
    </BaseIcon>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 5.5h12M7.5 5.5V3.5h5v2M6 5.5l.7 11h6.6l.7-11" />
    </BaseIcon>
  );
}

export function IconUpload(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M10 13V4M6.5 7.5 10 4l3.5 3.5" />
      <path d="M3.5 13.5v3h13v-3" />
    </BaseIcon>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M10 3.5v9M6.5 9 10 12.5 13.5 9" />
      <path d="M3.5 13.5v3h13v-3" />
    </BaseIcon>
  );
}

export function IconTable(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3" y="4" width="14" height="12" />
      <path d="M3 8h14M8.5 8v8" />
    </BaseIcon>
  );
}

export function IconCopy(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="7" y="7" width="9.5" height="9.5" />
      <path d="M13 7V3.5H3.5V13H7" />
    </BaseIcon>
  );
}

export function IconPrint(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M6 7V3.5h8V7" />
      <rect x="3" y="7" width="14" height="6.5" />
      <rect x="6" y="11" width="8" height="5.5" fill="#ffffff" />
    </BaseIcon>
  );
}

export function IconFile(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5 3h7l3 3v11H5V3Z" />
      <path d="M7.5 10h5M7.5 13h3.5" />
    </BaseIcon>
  );
}

export function IconBook(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 4.5h5.5a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 0-1.5-1.5H3v-10Z" />
      <path d="M17 4.5h-5.5A1.5 1.5 0 0 0 10 6v10a1.5 1.5 0 0 1 1.5-1.5H17v-10Z" />
    </BaseIcon>
  );
}

export function IconReceipt(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5 3h10v14l-2-1.5L11 17l-1-.8L9 17l-2-1.5L5 17V3Z" />
      <path d="M7.5 7.5h5M7.5 10.5h3.5" />
    </BaseIcon>
  );
}

export function IconHeart(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M10 16.2 4.2 10.4a3.6 3.6 0 0 1 5.1-5.1L10 6l.7-.7a3.6 3.6 0 1 1 5.1 5.1L10 16.2Z" />
    </BaseIcon>
  );
}

export function IconSpinner(props: IconProps) {
  return (
    <BaseIcon {...props} className={`animate-spin ${props.className ?? 'h-4 w-4'}`}>
      <path d="M10 3a7 7 0 1 1-7 7" />
    </BaseIcon>
  );
}
