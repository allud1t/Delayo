interface TimeLeftLabels {
  day: string;
  hour: string;
  minute: string;
  now: string;
}

const MAX_DATE_FORMATTERS = 32;
const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getCachedDateTimeFormat(
  locale: string,
  cacheKeySuffix: string,
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat {
  const key = `${locale}|${cacheKeySuffix}`;
  const cached = dateFormatterCache.get(key);
  if (cached) {
    return cached;
  }

  if (dateFormatterCache.size >= MAX_DATE_FORMATTERS) {
    const oldestKey = dateFormatterCache.keys().next().value;
    if (oldestKey !== undefined) {
      dateFormatterCache.delete(oldestKey);
    }
  }

  const formatter = new Intl.DateTimeFormat(locale, options);
  dateFormatterCache.set(key, formatter);
  return formatter;
}

function shouldUseHour12(locale: string): boolean {
  return locale.startsWith('en');
}

export function formatDateTime(timestamp: number, locale: string): string {
  const hour12 = shouldUseHour12(locale);
  return getCachedDateTimeFormat(locale, `datetime:${hour12}`, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12,
  }).format(timestamp);
}

export function formatCalendarDate(
  timestamp: number,
  locale: string,
  options: Intl.DateTimeFormatOptions
): string {
  const optionsKey = Object.keys(options)
    .sort()
    .map((key) => `${key}:${String(options[key as keyof Intl.DateTimeFormatOptions])}`)
    .join(',');
  return getCachedDateTimeFormat(locale, `calendar:${optionsKey}`, options).format(
    timestamp
  );
}

export function formatClockTime(timestamp: number, locale: string): string {
  const hour12 = shouldUseHour12(locale);
  return getCachedDateTimeFormat(locale, `clock:${hour12}`, {
    hour: '2-digit',
    minute: '2-digit',
    hour12,
  }).format(timestamp);
}

export function formatTimeLeft(
  wakeTime: number,
  labels: TimeLeftLabels
): string {
  const diff = wakeTime - Date.now();

  if (diff <= 0) {
    return labels.now;
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) {
    return `${days}${labels.day} ${hours}${labels.hour}`;
  }

  if (hours > 0) {
    return `${hours}${labels.hour} ${minutes}${labels.minute}`;
  }

  return `${minutes}${labels.minute}`;
}
