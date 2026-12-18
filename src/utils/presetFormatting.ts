export interface FormattedPresetLabel {
  title: string;
  meta: string | null;
}

/**
 * Splits a localized preset string such as "Tonight (at 18:00)" or
 * "Later today (+3h) (22:30)" into a primary action title and compact timing metadata.
 */
export function splitPresetLabel(rawLabel: string): FormattedPresetLabel {
  const trimmed = rawLabel.trim();
  const firstParenIndex = trimmed.indexOf('(');

  if (firstParenIndex <= 0) {
    return { title: trimmed, meta: null };
  }

  const title = trimmed.slice(0, firstParenIndex).trim();
  const rest = trimmed.slice(firstParenIndex);

  const groups: string[] = [];
  const regex = /\(([^()]+)\)/g;
  let match: RegExpExecArray | null = regex.exec(rest);

  while (match !== null) {
    const content = match[1].trim();
    if (content) {
      groups.push(content);
    }
    match = regex.exec(rest);
  }

  if (groups.length === 0) {
    return { title: trimmed, meta: null };
  }

  return {
    title,
    meta: groups.join(' · '),
  };
}

/**
 * Extracts a clean hostname from a browser tab URL for secondary metadata display.
 */
export function extractTabDomain(url?: string): string | null {
  if (!url) {
    return null;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'chrome:' || parsed.protocol === 'edge:') {
      return parsed.protocol.replace(':', '') + '://' + parsed.hostname;
    }

    return parsed.hostname.replace(/^www\./, '') || null;
  } catch {
    return null;
  }
}

/**
 * Returns true when a tab favicon URL uses a scheme the extension UI can load
 * without triggering local-resource or internal browser security console errors.
 */
export function isRenderableFaviconUrl(url?: string): url is string {
  if (!url) {
    return false;
  }

  if (/^data:image\//i.test(url)) {
    return true;
  }

  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Formats a tab counter for compact badges, capping at `<max>+` when it exceeds `max`.
 */
export function formatCompactCount(count: number, max = 999): string {
  if (!Number.isFinite(count) || count <= 0) {
    return '0';
  }

  const normalized = Math.floor(count);
  return normalized > max ? `${max}+` : String(normalized);
}
