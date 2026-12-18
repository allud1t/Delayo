import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

const baseSvgProps = (size: number, className = '') => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.65,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const,
});

export function DelayoMark({
  className = '',
  size = 34,
}: IconProps): React.ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 34 34'
      fill='none'
      className={className}
      aria-hidden='true'
    >
      <path
        d='M11 0H23A11 11 0 0 1 34 11V23A11 11 0 0 1 23 34H4A4 4 0 0 1 0 30V11A11 11 0 0 1 11 0Z'
        fill='#FF7A00'
      />
      <g transform='translate(11 9) scale(0.03125)'>
        <path
          d='M32 0C14.3 0 0 14.3 0 32S14.3 64 32 64l0 11c0 42.4 16.9 83.1 46.9 113.1L146.7 256 78.9 323.9C48.9 353.9 32 394.6 32 437l0 11c-17.7 0-32 14.3-32 32s14.3 32 32 32l32 0 256 0 32 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l0-11c0-42.4-16.9-83.1-46.9-113.1L237.3 256l67.9-67.9c30-30 46.9-70.7 46.9-113.1l0-11c17.7 0 32-14.3 32-32s-14.3-32-32-32L320 0 64 0 32 0zM96 75l0-11 192 0 0 11c0 19-5.6 37.4-16 53L112 128c-10.3-15.6-16-34-16-53zm16 309c3.5-5.3 7.6-10.3 12.1-14.9L192 301.3l67.9 67.9c4.6 4.6 8.6 9.6 12.1 14.9L112 384z'
          fill='#3B1B00'
        />
      </g>
    </svg>
  );
}

export function ArrowLeftIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M19 12H5' />
      <path d='m12 19-7-7 7-7' />
    </svg>
  );
}

export function ArrowRightIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M5 12h14' />
      <path d='m12 5 7 7-7 7' />
    </svg>
  );
}

export function ArrowUpRightIcon({
  size = 14,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M7 17 17 7' />
      <path d='M7 7h10v10' />
    </svg>
  );
}

export function BoltIcon({
  size = 15,
  className = '',
  filled = false,
}: IconProps & { filled?: boolean }): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)} fill={filled ? 'currentColor' : 'none'}>
      <path d='M13 2 4 14h7l-1 8 9-12h-7l1-8Z' />
    </svg>
  );
}

export function SettingsIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z' />
      <circle cx='12' cy='12' r='3' />
    </svg>
  );
}

export function SunIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <circle cx='12' cy='12' r='4' />
      <path d='M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' />
    </svg>
  );
}

export function MoonIcon({
  size = 15,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z' />
    </svg>
  );
}

export function ClockIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <circle cx='12' cy='12' r='9' />
      <path d='M12 7v5l3 2' />
    </svg>
  );
}

export function SunsetIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M12 10V3' />
      <path d='m4.93 10.93 1.41 1.41' />
      <path d='M2 18h2' />
      <path d='M20 18h2' />
      <path d='m19.07 10.93-1.41 1.41' />
      <path d='M22 22H2' />
      <path d='m16 6-4 4-4-4' />
      <path d='M16 18a4 4 0 0 0-8 0' />
    </svg>
  );
}

export function SunriseIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M12 2v8' />
      <path d='m4.93 10.93 1.41 1.41' />
      <path d='M2 18h2' />
      <path d='M20 18h2' />
      <path d='m19.07 10.93-1.41 1.41' />
      <path d='M22 22H2' />
      <path d='m8 6 4-4 4 4' />
      <path d='M16 18a4 4 0 0 0-8 0' />
    </svg>
  );
}

export function WeekendIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3' />
      <path d='M2 11a2 2 0 0 1 2 2v3h16v-3a2 2 0 0 1 4 0v5H2v-5a2 2 0 0 1 0-2Z' />
      <path d='M6 18v2M18 18v2' />
    </svg>
  );
}

export function CalendarIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <rect x='3' y='4' width='18' height='17' rx='2.5' />
      <path d='M8 2v4M16 2v4M3 10h18' />
    </svg>
  );
}

export function CalendarRangeIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <rect x='3' y='4' width='18' height='17' rx='2.5' />
      <path d='M8 2v4M16 2v4M3 10h18' />
      <path d='M8 14h3M13 14h3M8 17h5' />
    </svg>
  );
}

export function CompassIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <circle cx='12' cy='12' r='9' />
      <polygon points='15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5' />
    </svg>
  );
}

export function RepeatIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='m17 2 4 4-4 4' />
      <path d='M3 11v-1a4 4 0 0 1 4-4h14' />
      <path d='m7 22-4-4 4-4' />
      <path d='M21 13v1a4 4 0 0 1-4 4H3' />
    </svg>
  );
}

export function QueueIcon({
  size = 16,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M4 6h16M4 12h10M4 18h14' />
      <circle cx='19' cy='12' r='1.5' fill='currentColor' stroke='none' />
    </svg>
  );
}

export function ChevronLeftIcon({
  size = 14,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='m15 18-6-6 6-6' />
    </svg>
  );
}

export function ChevronRightIcon({
  size = 14,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='m9 18 6-6-6-6' />
    </svg>
  );
}

export function ChevronDownIcon({
  size = 13,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='m6 9 6 6 6-6' />
    </svg>
  );
}

export function CheckIcon({
  size = 13,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M20 6 9 17l-5-5' />
    </svg>
  );
}

export function CloseIcon({
  size = 15,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M18 6 6 18M6 6l12 12' />
    </svg>
  );
}

export function TrashIcon({
  size = 14,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M3 6h18' />
      <path d='M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2' />
      <path d='M19 6v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' />
    </svg>
  );
}

export function CoffeeHeartIcon({
  size = 14,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M17 8h1a4 4 0 1 1 0 8h-1' />
      <path d='M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z' />
      <path d='M6 2v2M10 2v2M14 2v2' />
    </svg>
  );
}

export function GlobeIcon({
  size = 15,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <circle cx='12' cy='12' r='9' />
      <path d='M3.6 9h16.8M3.6 15h16.8' />
      <path d='M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z' />
    </svg>
  );
}

export function ChartIcon({
  size = 15,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M3 3v18h18' />
      <path d='m7 14 4-4 4 3 5-6' />
    </svg>
  );
}

export function CheckSquareIcon({
  size = 15,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <rect x='3' y='3' width='18' height='18' rx='4' />
      <path d='m8 12 3 3 5-6' />
    </svg>
  );
}

export function HistoryIcon({
  size = 15,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M3 12a9 9 0 1 0 3-6.7L3 8' />
      <path d='M3 3v5h5' />
      <path d='M12 7v5l3 2' />
    </svg>
  );
}

export function SearchIcon({
  size = 15,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <circle cx='11' cy='11' r='7' />
      <path d='m21 21-4.3-4.3' />
    </svg>
  );
}

export function StarIcon({
  size = 15,
  filled = false,
  className = '',
}: IconProps & { filled?: boolean }): React.ReactElement {
  return (
    <svg
      {...baseSvgProps(size, className)}
      fill={filled ? 'currentColor' : 'none'}
    >
      <polygon points='12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2' />
    </svg>
  );
}

export function DownloadIcon({
  size = 14,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M12 3v12' />
      <path d='m7 10 5 5 5-5' />
      <path d='M5 21h14' />
    </svg>
  );
}

export function UploadIcon({
  size = 14,
  className = '',
}: IconProps): React.ReactElement {
  return (
    <svg {...baseSvgProps(size, className)}>
      <path d='M12 15V3' />
      <path d='m7 8 5-5 5 5' />
      <path d='M5 21h14' />
    </svg>
  );
}

export function PresetOptionIcon({
  presetId,
  className = '',
  size = 16,
}: {
  presetId: string;
  className?: string;
  size?: number;
}): React.ReactElement {
  switch (presetId) {
    case 'later_today':
      return <ClockIcon size={size} className={className} />;
    case 'tonight':
      return <MoonIcon size={size} className={className} />;
    case 'tomorrow':
      return <SunriseIcon size={size} className={className} />;
    case 'weekend':
      return <WeekendIcon size={size} className={className} />;
    case 'next_week':
      return <CalendarIcon size={size} className={className} />;
    case 'next_month':
      return <CalendarRangeIcon size={size} className={className} />;
    case 'someday':
      return <CompassIcon size={size} className={className} />;
    default:
      return <SunsetIcon size={size} className={className} />;
  }
}

export function EmptyQueueIllustration({
  className = '',
}: {
  className?: string;
}): React.ReactElement {
  return (
    <svg
      width='144'
      height='96'
      viewBox='0 0 144 96'
      fill='none'
      className={className}
      aria-hidden='true'
    >
      <rect
        x='18'
        y='18'
        width='108'
        height='60'
        rx='12'
        fill='var(--dl-surface)'
        stroke='var(--dl-border-strong)'
        strokeDasharray='4 4'
      />
      <rect
        x='30'
        y='30'
        width='84'
        height='12'
        rx='4'
        fill='var(--dl-well)'
      />
      <rect
        x='30'
        y='48'
        width='54'
        height='8'
        rx='3'
        fill='var(--dl-well)'
      />
      <rect x='91' y='43' width='30' height='30' rx='10' fill='var(--dl-ember-soft)' />
      <path
        d='M102 47H110A7 7 0 0 1 117 54V62A7 7 0 0 1 110 69H97.5A2.5 2.5 0 0 1 95 66.5V54A7 7 0 0 1 102 47Z'
        fill='#FF7A00'
      />
      <g transform='translate(102 52.5) scale(0.0215)'>
        <path
          d='M32 0C14.3 0 0 14.3 0 32S14.3 64 32 64l0 11c0 42.4 16.9 83.1 46.9 113.1L146.7 256 78.9 323.9C48.9 353.9 32 394.6 32 437l0 11c-17.7 0-32 14.3-32 32s14.3 32 32 32l32 0 256 0 32 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l0-11c0-42.4-16.9-83.1-46.9-113.1L237.3 256l67.9-67.9c30-30 46.9-70.7 46.9-113.1l0-11c17.7 0 32-14.3 32-32s-14.3-32-32-32L320 0 64 0 32 0zM96 75l0-11 192 0 0 11c0 19-5.6 37.4-16 53L112 128c-10.3-15.6-16-34-16-53zm16 309c3.5-5.3 7.6-10.3 12.1-14.9L192 301.3l67.9 67.9c4.6 4.6 8.6 9.6 12.1 14.9L112 384z'
          fill='#3B1B00'
        />
      </g>
    </svg>
  );
}

export function OnboardingIllustration({
  step,
}: {
  step: number;
}): React.ReactElement {
  if (step === 0) {
    return (
      <svg
        width='168'
        height='96'
        viewBox='0 0 168 96'
        fill='none'
        aria-hidden='true'
      >
        <rect
          x='16'
          y='14'
          width='136'
          height='68'
          rx='14'
          fill='var(--dl-surface)'
          stroke='var(--dl-border)'
        />
        <rect
          x='28'
          y='24'
          width='44'
          height='10'
          rx='5'
          fill='var(--dl-well)'
        />
        <rect
          x='78'
          y='24'
          width='34'
          height='10'
          rx='5'
          fill='var(--dl-well)'
        />
        <rect x='66' y='38' width='36' height='36' rx='12' fill='var(--dl-ember-soft)' />
        <path
          d='M79.5 43H88.5A8.5 8.5 0 0 1 97 51.5V60.5A8.5 8.5 0 0 1 88.5 69H74A3 3 0 0 1 71 66V51.5A8.5 8.5 0 0 1 79.5 43Z'
          fill='#FF7A00'
        />
        <g transform='translate(79.5 49.5) scale(0.025)'>
          <path
            d='M32 0C14.3 0 0 14.3 0 32S14.3 64 32 64l0 11c0 42.4 16.9 83.1 46.9 113.1L146.7 256 78.9 323.9C48.9 353.9 32 394.6 32 437l0 11c-17.7 0-32 14.3-32 32s14.3 32 32 32l32 0 256 0 32 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l0-11c0-42.4-16.9-83.1-46.9-113.1L237.3 256l67.9-67.9c30-30 46.9-70.7 46.9-113.1l0-11c17.7 0 32-14.3 32-32s-14.3-32-32-32L320 0 64 0 32 0zM96 75l0-11 192 0 0 11c0 19-5.6 37.4-16 53L112 128c-10.3-15.6-16-34-16-53zm16 309c3.5-5.3 7.6-10.3 12.1-14.9L192 301.3l67.9 67.9c4.6 4.6 8.6 9.6 12.1 14.9L112 384z'
            fill='#3B1B00'
          />
        </g>
      </svg>
    );
  }

  if (step === 1) {
    return (
      <svg
        width='168'
        height='96'
        viewBox='0 0 168 96'
        fill='none'
        aria-hidden='true'
      >
        <rect
          x='14'
          y='14'
          width='66'
          height='30'
          rx='8'
          fill='var(--dl-surface)'
          stroke='var(--dl-border-strong)'
        />
        <rect
          x='88'
          y='14'
          width='66'
          height='30'
          rx='8'
          fill='var(--dl-ember-soft)'
          stroke='var(--dl-ember)'
        />
        <rect
          x='14'
          y='52'
          width='66'
          height='30'
          rx='8'
          fill='var(--dl-surface)'
          stroke='var(--dl-border)'
        />
        <rect
          x='88'
          y='52'
          width='66'
          height='30'
          rx='8'
          fill='var(--dl-surface)'
          stroke='var(--dl-border)'
        />
        <circle cx='100' cy='29' r='4' fill='var(--dl-ember)' />
        <rect
          x='110'
          y='26'
          width='32'
          height='6'
          rx='3'
          fill='var(--dl-ember)'
        />
        <rect
          x='24'
          y='26'
          width='42'
          height='6'
          rx='3'
          fill='var(--dl-well)'
        />
        <rect
          x='24'
          y='64'
          width='36'
          height='6'
          rx='3'
          fill='var(--dl-well)'
        />
        <rect
          x='98'
          y='64'
          width='40'
          height='6'
          rx='3'
          fill='var(--dl-well)'
        />
      </svg>
    );
  }

  if (step === 2) {
    return (
      <svg
        width='168'
        height='96'
        viewBox='0 0 168 96'
        fill='none'
        aria-hidden='true'
      >
        <rect
          x='26'
          y='12'
          width='116'
          height='72'
          rx='12'
          fill='var(--dl-surface)'
          stroke='var(--dl-border-strong)'
        />
        <path d='M26 32H142' stroke='var(--dl-border)' />
        <rect
          x='38'
          y='19'
          width='42'
          height='6'
          rx='3'
          fill='var(--dl-ink)'
          fillOpacity='0.22'
        />
        <circle cx='54' cy='50' r='5' fill='var(--dl-well)' />
        <circle cx='74' cy='50' r='5' fill='var(--dl-well)' />
        <circle cx='94' cy='50' r='8' fill='var(--dl-ember)' />
        <circle cx='114' cy='50' r='5' fill='var(--dl-well)' />
        <circle cx='54' cy='68' r='5' fill='var(--dl-well)' />
        <circle cx='74' cy='68' r='5' fill='var(--dl-well)' />
        <circle cx='94' cy='68' r='5' fill='var(--dl-well)' />
        <circle cx='114' cy='68' r='5' fill='var(--dl-well)' />
      </svg>
    );
  }

  if (step === 3) {
    return (
      <svg
        width='168'
        height='96'
        viewBox='0 0 168 96'
        fill='none'
        aria-hidden='true'
      >
        <rect
          x='22'
          y='18'
          width='124'
          height='60'
          rx='14'
          fill='var(--dl-surface)'
          stroke='var(--dl-border)'
        />
        {[0, 1, 2, 3, 4].map((idx) => (
          <circle
            key={idx}
            cx={44 + idx * 20}
            cy='42'
            r='7.5'
            fill={idx === 1 || idx === 3 ? 'var(--dl-ember)' : 'var(--dl-well)'}
          />
        ))}
        <path
          d='M44 62H124'
          stroke='var(--dl-border-strong)'
          strokeWidth='2'
          strokeLinecap='round'
        />
        <path
          d='M64 62H104'
          stroke='var(--dl-ember)'
          strokeWidth='2.5'
          strokeLinecap='round'
        />
      </svg>
    );
  }

  return (
    <svg
      width='168'
      height='96'
      viewBox='0 0 168 96'
      fill='none'
      aria-hidden='true'
    >
      <rect
        x='20'
        y='14'
        width='128'
        height='68'
        rx='12'
        fill='var(--dl-surface)'
        stroke='var(--dl-border)'
      />
      <rect
        x='32'
        y='26'
        width='58'
        height='7'
        rx='3.5'
        fill='var(--dl-ink)'
        fillOpacity='0.24'
      />
      <rect
        x='108'
        y='24'
        width='28'
        height='12'
        rx='6'
        fill='var(--dl-ember)'
      />
      <circle cx='129' cy='30' r='4' fill='var(--dl-ember-ink)' />
      <rect
        x='32'
        y='48'
        width='48'
        height='7'
        rx='3.5'
        fill='var(--dl-well)'
      />
      <rect
        x='108'
        y='46'
        width='28'
        height='12'
        rx='6'
        fill='var(--dl-well)'
      />
      <circle cx='115' cy='52' r='4' fill='var(--dl-ink-muted)' />
      <rect
        x='32'
        y='66'
        width='104'
        height='6'
        rx='3'
        fill='var(--dl-well)'
      />
    </svg>
  );
}
